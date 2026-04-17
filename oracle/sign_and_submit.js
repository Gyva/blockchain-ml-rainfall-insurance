require('dotenv').config();
const ethers = require('ethers');

// Environment variables:
// ORACLE_PRIVATE_KEY - private key used to sign reports
// CONTRACT_ADDRESS - deployed RainfallInsurance contract address
// PROVIDER_URL - JSON-RPC URL (e.g., http://localhost:8545 or Infura URL with key)

const { ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS, PROVIDER_URL } = process.env;

if (!ORACLE_PRIVATE_KEY || !CONTRACT_ADDRESS) {
  console.error('Set ORACLE_PRIVATE_KEY and CONTRACT_ADDRESS in .env');
  process.exit(1);
}

const provider = new ethers.providers.JsonRpcProvider(PROVIDER_URL || 'http://localhost:8545');
const wallet = new ethers.Wallet(ORACLE_PRIVATE_KEY, provider);

const abi = [
  'function reportDroughtSigned(bool,uint256,bytes)'
];

const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, wallet);

async function signAndSubmit(drought, nonce) {
  // solidityKeccak256 requires types and values
  const types = ['address', 'bool', 'uint256'];
  const values = [CONTRACT_ADDRESS, drought, nonce];
  const hash = ethers.utils.solidityKeccak256(types, values);

  // ethers v5: signMessage to prefix with the Ethereum message header automatically
  const sig = await wallet.signMessage(ethers.utils.arrayify(hash));

  console.log('Signed report:', { drought, nonce, signature: sig });

  // Recover address from signature and compare with contract oracle
  try {
    const recovered = ethers.utils.recoverAddress(ethers.utils.hashMessage(ethers.utils.arrayify(hash)), sig);
    console.log('Recovered signer from signature:', recovered);
    const onchainOracle = await contract.provider.call({ to: CONTRACT_ADDRESS, data: '0x' });

    // fetch oracle via contract read
    const oracleAddr = await contract.oracle();
    console.log('Oracle address recorded on contract:', oracleAddr);
    if (recovered.toLowerCase() !== oracleAddr.toLowerCase()) {
      console.error('Recovered signer does NOT match contract.oracle — aborting submit');
      return;
    }
  } catch (e) {
    console.warn('Signer recovery check failed:', e.message || e);
  }

  const tx = await contract.reportDroughtSigned(drought, nonce, sig, { gasLimit: 200000 });
  console.log('Submitted tx hash:', tx.hash);
  const receipt = await tx.wait();
  console.log('Tx mined in block', receipt.blockNumber);
}

// node sign_and_submit.js true 12345
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error('Usage: node sign_and_submit.js <drought:true|false> [nonce]');
    process.exit(1);
  }
  const drought = args[0] === 'true' || args[0] === '1';
  const nonce = args[1] ? ethers.BigNumber.from(args[1]).toString() : Date.now();
  signAndSubmit(drought, nonce).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
