import React, { useState } from 'react'
import { ethers } from 'ethers'

const ABI = [
  'function buyPolicy() payable',
  'function claimPayout()',
  'function policies(address) view returns (uint256 payout, bool claimed)',
  'function setDrought(bool)'
]

export default function App() {
  const [status, setStatus] = useState('Connect a wallet to continue')
  const [contractAddress, setContractAddress] = useState(import.meta.env.VITE_CONTRACT_ADDRESS || '')
  const [oracleUrl, setOracleUrl] = useState(import.meta.env.VITE_ORACLE_URL || 'http://localhost:8000')
  const [buyAmount, setBuyAmount] = useState('0.01')
  const [provider, setProvider] = useState(null)
  const [signer, setSigner] = useState(null)
  const [lastOracleResult, setLastOracleResult] = useState(null)
  const [farmerAddress, setFarmerAddress] = useState('')
  const [policyPayout, setPolicyPayout] = useState(null)
  const [policyClaimed, setPolicyClaimed] = useState(null)
  const [chain, setChain] = useState('')
  const [chainId, setChainId] = useState(null)
  const [balance, setBalance] = useState('')
  const [formError, setFormError] = useState('')
  const [toasts, setToasts] = useState([])
  const [expectedChain, setExpectedChain] = useState(import.meta.env.VITE_EXPECTED_CHAIN || '')

  function showToast(message, type = 'info', ms = 3500) {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms)
  }

  async function connectWallet() {
    if (!window.ethereum) {
      setStatus('No wallet found')
      return
    }
    try {
      const p = new ethers.BrowserProvider(window.ethereum)
      const s = await p.getSigner()
      setProvider(p)
      setSigner(s)
      setStatus('Wallet connected')
      showToast('Wallet connected', 'success')
      try {
        const addr = await s.getAddress()
        const net = await p.getNetwork()
        const bal = await p.getBalance(addr)
        setChain(net.name || String(net.chainId))
        setChainId(net.chainId)
        setBalance(ethers.formatEther(bal))
        setFarmerAddress(addr)
      } catch (e) {
        // ignore per-wallet fetch errors
      }
    } catch (err) {
      setStatus('Connection rejected')
      showToast('Wallet connection rejected', 'error')
    }
  }

  function contractInstance() {
    if (!signer) throw new Error('connect wallet first')
    if (!contractAddress || !/^0x[0-9a-fA-F]{40}$/.test(contractAddress)) throw new Error('invalid contract address')
    return new ethers.Contract(contractAddress, ABI, signer)
  }

  async function refreshBalance(addr) {
    try {
      if (!provider) return
      const address = addr || (signer ? await signer.getAddress() : null)
      if (!address) return
      const bal = await provider.getBalance(address)
      setBalance(ethers.formatEther(bal))
    } catch (e) {
      // ignore
    }
  }

  async function getPolicy() {
    try {
      if (!signer) throw new Error('connect wallet first')
      const addr = await signer.getAddress()
      setFarmerAddress(addr)
      const contract = contractInstance()
      const p = await contract.policies(addr)
      // p may be an array-like [payout, claimed]
      const payoutWei = p[0] || p.payout || 0n
      const claimed = p[1] !== undefined ? p[1] : p.claimed
      const payout = payoutWei ? ethers.formatEther(payoutWei) : '0'
      setPolicyPayout(payout)
      setPolicyClaimed(Boolean(claimed))
      setStatus('Policy loaded')
      showToast('Policy loaded', 'info')
    } catch (e) {
      const msg = e.reason || e.message || e
      setStatus('Get policy failed: ' + msg)
      showToast('Get policy failed: ' + msg, 'error')
    }
  }

  async function buyPolicy() {
    setFormError('')
    if (!/^\d+(\.\d+)?$/.test(buyAmount) || Number(buyAmount) <= 0) {
      setFormError('Enter a valid premium amount (number > 0)')
      return
    }
    try {
      const contract = contractInstance()
      const tx = await contract.buyPolicy({ value: ethers.parseEther(buyAmount) })
      setStatus('Submitting purchase transaction...')
      await tx.wait()
      setStatus('Policy purchased')
      showToast('Policy purchased', 'success')
      await getPolicy()
      await refreshBalance()
    } catch (e) {
      const msg = e.reason || e.message || e
      setStatus('Buy failed: ' + msg)
      showToast('Buy failed: ' + msg, 'error')
    }
  }

  async function claimPayout() {
    try {
      const contract = contractInstance()
      const tx = await contract.claimPayout()
      setStatus('Submitting claim transaction...')
      await tx.wait()
      setStatus('Claim submitted')
      showToast('Claim submitted', 'success')
      await getPolicy()
      await refreshBalance()
    } catch (e) {
      const msg = e.reason || e.message || e
      setStatus('Claim failed: ' + msg)
      showToast('Claim failed: ' + msg, 'error')
    }
  }

  async function queryOracle(rainfall = 20, temp = 30) {
    try {
      const res = await fetch(`${oracleUrl}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rainfall_30d: rainfall, avg_temp: temp })
      })
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`)
      const data = await res.json()
      setLastOracleResult(data)
      setStatus('Oracle responded')
      const droughtText = data.drought ? 'DROUGHT' : 'no drought'
      showToast(`Oracle: ${droughtText} (p=${Number(data.probability).toFixed(2)})`, data.drought ? 'error' : 'info')
      return data
    } catch (e) {
      const msg = e.message || e
      setStatus('Oracle call failed: ' + msg)
      showToast('Oracle call failed: ' + msg, 'error')
      return null
    }
  }

  async function setDroughtOnChain(value = true) {
    try {
      const contract = contractInstance()
      const tx = await contract.setDrought(value)
      setStatus('Submitting setDrought transaction...')
      await tx.wait()
      setStatus('setDrought executed')
      showToast('setDrought executed', 'success')
    } catch (e) {
      const msg = e.reason || e.message || e
      setStatus('setDrought failed: ' + msg)
      showToast('setDrought failed: ' + msg, 'error')
    }
  }

  // network mismatch detection
  let networkMismatch = false
  if (expectedChain && expectedChain.trim() !== '') {
    if (/^\d+$/.test(expectedChain.trim())) {
      networkMismatch = String(chainId) !== expectedChain.trim()
    } else {
      networkMismatch = (chain || '').toLowerCase() !== expectedChain.trim().toLowerCase()
    }
  }

  return (
    <div className="app">
      <div className="header">
        <div className="logo">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="20" height="18" rx="3" fill="#374151"/></svg>
          <div>
            <div className="title">Blockchain and Machine Learning–Enabled Rainfall Insurance</div>
            <div className="muted">A Case Study of Automated On-Chain Drought Compensation for Rice Farmers in the Rwamagana Irrigation Scheme, Rwanda</div>
          </div>
        </div>
        <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end'}}>
          <div className="status">{status}</div>
          <div className="topbar">
            <div className="chip">{chain || '—'}</div>
            {networkMismatch && <div className="chip warning">Network mismatch: {expectedChain}</div>}
            <div className="chip">Balance: {balance ? Number(balance).toFixed(4) + ' ETH' : '—'}</div>
            <div className="chip">{farmerAddress ? farmerAddress.slice(0,6) + '...' + farmerAddress.slice(-4) : 'No account'}</div>
          </div>
        </div>
      </div>

      <div className="grid">
        <div>
          <div className="card">
            <h3>Wallet & Contract</h3>
            <div className="muted">Connect and enter contract address</div>
            <div className="form-row" style={{ marginTop: 12 }}>
              <button onClick={connectWallet}>Connect Wallet</button>
              <button className="secondary" onClick={getPolicy}>Refresh Policy</button>
            </div>

            <div style={{ marginTop: 12 }}>
              <div className="muted">Contract Address</div>
              <div className="form-row">
                <input type="text" value={contractAddress} onChange={(e) => setContractAddress(e.target.value)} placeholder="0x..." />
              </div>
                    <div style={{ marginTop: 8 }}>
                      <div className="muted">Expected Network (name or chainId)</div>
                      <div className="form-row">
                        <input type="text" value={expectedChain} onChange={(e) => setExpectedChain(e.target.value)} placeholder="e.g. sepolia or 11155111" />
                      </div>
                    </div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Buy Policy</h3>
            <div className="muted">Send premium to purchase a simple policy (demo payout = 2x premium)</div>
            <div className="form-row">
              <input type="text" value={buyAmount} onChange={(e) => setBuyAmount(e.target.value)} style={{ width: 120 }} />
              <button onClick={buyPolicy}>Buy Policy</button>
            </div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Claim</h3>
            <div className="muted">Claim payout if drought has been declared</div>
            <div className="form-row">
              <button onClick={claimPayout}>Claim Payout</button>
            </div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Oracle</h3>
            <div className="muted">Query the ML oracle</div>
            <div style={{ marginTop: 8 }}>
              <div className="muted">Oracle URL</div>
              <div className="form-row">
                <input type="text" value={oracleUrl} onChange={(e) => setOracleUrl(e.target.value)} />
                <button onClick={() => queryOracle()}>Query</button>
              </div>
            </div>
            <div style={{ marginTop: 8 }}>
              <div className="muted">Owner actions</div>
              <div className="form-row">
                <button onClick={() => setDroughtOnChain(true)}>Set Drought (owner)</button>
                <button className="secondary" onClick={() => setDroughtOnChain(false)}>Clear Drought (owner)</button>
              </div>
            </div>
            {lastOracleResult && (
              <div className="oracle-result">
                <div><strong>Drought:</strong> {String(lastOracleResult.drought)}</div>
                <div className="muted">Probability: {Number(lastOracleResult.probability).toFixed(2)}</div>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card">
            <h3>Policy Status</h3>
            <div className="muted">Connected farmer and stored policy details</div>
            <div style={{ marginTop: 12 }}>
              <div className="policy-item"><div className="muted">Farmer</div><div style={{ wordBreak: 'break-all' }}>{farmerAddress || '—'}</div></div>
              <div className="policy-item"><div className="muted">Payout</div><div>{policyPayout ?? '—'} ETH</div></div>
              <div className="policy-item"><div className="muted">Claimed</div><div>{policyClaimed === null ? '—' : policyClaimed ? 'Yes' : 'No'}</div></div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Instructions</h3>
            <div className="muted">Paste the deployed contract address and use the wallet buttons to interact. Use the oracle query to simulate a drought detection.</div>
          </div>
        </div>
      </div>
          <div className="toast-container">
            {toasts.map((t) => (
              <div key={t.id} className={`toast ${t.type}`}>
                <div>{t.message}</div>
                <div className="close" onClick={() => setToasts((arr) => arr.filter((x) => x.id !== t.id))}>✕</div>
              </div>
            ))}
          </div>
    </div>
  )
}
