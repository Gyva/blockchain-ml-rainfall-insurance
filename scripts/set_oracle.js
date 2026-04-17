/*
  Usage: node scripts/set_oracle.js
  Requires these env vars set (project root .env):
    SEPOLIA_URL - JSON-RPC URL
    DEPLOYER_PRIVATE_KEY - owner/deployer private key (must have funds and be contract owner)
  And in oracle/.env or environment:
    ORACLE_PRIVATE_KEY - the oracle signing key (we'll use its address)
    CONTRACT_ADDRESS - deployed RainfallInsurance contract address
*/

require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
// also load oracle/.env for CONTRACT_ADDRESS or ORACLE_PRIVATE_KEY if present
require('dotenv').config({ path: require('path').resolve(__dirname, '..', 'oracle', '.env') });

const { ethers } = require('ethers');

async function main() {
  const { SEPOLIA_URL, DEPLOYER_PRIVATE_KEY, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS } = process.env;
  if (!SEPOLIA_URL || !DEPLOYER_PRIVATE_KEY || !ORACLE_PRIVATE_KEY || !CONTRACT_ADDRESS) {
    console.error('Missing one of SEPOLIA_URL, DEPLOYER_PRIVATE_KEY, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS in env');
    process.exit(1);
  }

  const provider = new ethers.providers.JsonRpcProvider(SEPOLIA_URL);
  const deployer = new ethers.Wallet(DEPLOYER_PRIVATE_KEY.startsWith('0x') ? DEPLOYER_PRIVATE_KEY : '0x' + DEPLOYER_PRIVATE_KEY, provider);
  const oracleWallet = new ethers.Wallet(ORACLE_PRIVATE_KEY.startsWith('0x') ? ORACLE_PRIVATE_KEY : '0x' + ORACLE_PRIVATE_KEY);

  const abi = [
    'function setOracle(address) external',
    'function oracle() view returns (address)'
  ];

  const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, deployer);

  console.log('Current oracle on contract:', await contract.oracle());
  console.log('Setting oracle to:', oracleWallet.address);
  const tx = await contract.setOracle(oracleWallet.address);
  console.log('Tx submitted:', tx.hash);
  const receipt = await tx.wait();
  console.log('Tx mined in block', receipt.blockNumber);
  console.log('New oracle on contract:', await contract.oracle());
}

main().catch((e) => { console.error(e); process.exit(1); });
