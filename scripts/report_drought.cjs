/*
  One-shot script to call reportDrought(true) using the oracle key.
  Usage: node scripts/report_drought.cjs
  Requires: oracle/.env with PROVIDER_URL, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS
*/

require('dotenv').config({ path: require('path').resolve(__dirname, '..', 'oracle', '.env') });
// Support both ethers v5 and v6 imports
const EthersImport = require('ethers');
const ethers = EthersImport.ethers ? EthersImport.ethers : EthersImport;

async function main() {
  const { PROVIDER_URL, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS } = process.env;
  if (!PROVIDER_URL || !ORACLE_PRIVATE_KEY || !CONTRACT_ADDRESS) {
    console.error('Missing PROVIDER_URL, ORACLE_PRIVATE_KEY, or CONTRACT_ADDRESS in oracle/.env');
    process.exit(1);
  }

  const provider = ethers.providers
    ? new ethers.providers.JsonRpcProvider(PROVIDER_URL)
    : new ethers.JsonRpcProvider(PROVIDER_URL);
  const key = ORACLE_PRIVATE_KEY.startsWith('0x') ? ORACLE_PRIVATE_KEY : '0x' + ORACLE_PRIVATE_KEY;
  let wallet;
  try {
    wallet = new ethers.Wallet(key, provider);
  } catch (e) {
    console.error('Invalid ORACLE_PRIVATE_KEY:', e.message || e);
    process.exit(1);
  }

  console.log('Oracle address:', await wallet.getAddress());
  let bal;
  if (typeof wallet.getBalance === 'function') {
    bal = await wallet.getBalance();
  } else {
    const addr = await wallet.getAddress();
    bal = await provider.getBalance(addr);
  }
  console.log(
    'Oracle balance:',
    typeof ethers.formatEther === 'function' ? ethers.formatEther(bal) : ethers.utils.formatEther(bal)
  );

  const abi = ['function reportDrought(bool)'];
  const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, wallet);

  try {
    const tx = await contract.reportDrought(true, { gasLimit: 200000 });
    console.log('Submitted tx:', tx.hash);
    const receipt = await tx.wait();
    console.log('Tx mined in block', receipt.blockNumber);
  } catch (e) {
    console.error('reportDrought failed:', e.reason || e.message || e);
    process.exit(1);
  }
}

main();
