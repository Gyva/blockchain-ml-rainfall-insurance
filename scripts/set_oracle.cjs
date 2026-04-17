/*
  CommonJS helper to set the contract oracle address.
  Usage: node scripts/set_oracle.cjs
  Requires env vars in project `.env` and `oracle/.env`:
    SEPOLIA_URL, DEPLOYER_PRIVATE_KEY, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS
*/

require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
require('dotenv').config({ path: require('path').resolve(__dirname, '..', 'oracle', '.env') });

const { ethers } = require('ethers');

(async function main(){
  const { SEPOLIA_URL, DEPLOYER_PRIVATE_KEY, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS } = process.env;
  if (!SEPOLIA_URL || !DEPLOYER_PRIVATE_KEY || !ORACLE_PRIVATE_KEY || !CONTRACT_ADDRESS) {
    console.error('Missing one of SEPOLIA_URL, DEPLOYER_PRIVATE_KEY, ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS in env');
    process.exit(1);
  }

  // A JSON-RPC provider in a way that works with ethers v5 and v6
  let provider;
  if (ethers.providers && ethers.providers.JsonRpcProvider) {
    provider = new ethers.providers.JsonRpcProvider(SEPOLIA_URL);
  } else if (ethers.JsonRpcProvider) {
    provider = new ethers.JsonRpcProvider(SEPOLIA_URL);
  } else if (typeof ethers.getDefaultProvider === 'function') {
    provider = ethers.getDefaultProvider(SEPOLIA_URL);
  } else {
    throw new Error('Unable to construct provider from ethers; unsupported ethers version');
  }
  const deployerKey = DEPLOYER_PRIVATE_KEY.startsWith('0x') ? DEPLOYER_PRIVATE_KEY : '0x' + DEPLOYER_PRIVATE_KEY;
  const deployer = new ethers.Wallet(deployerKey, provider);
  const oracleKey = ORACLE_PRIVATE_KEY.startsWith('0x') ? ORACLE_PRIVATE_KEY : '0x' + ORACLE_PRIVATE_KEY;
  const oracleWallet = new ethers.Wallet(oracleKey);

  const abi = [
    'function setOracle(address) external',
    'function oracle() view returns (address)'
  ];

  const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, deployer);

  try {
    const current = await contract.oracle();
    console.log('Current oracle on contract:', current);
    console.log('Setting oracle to:', oracleWallet.address);
    const tx = await contract.setOracle(oracleWallet.address);
    console.log('Tx submitted:', tx.hash);
    const receipt = await tx.wait();
    console.log('Tx mined in block', receipt.blockNumber);
    console.log('New oracle on contract:', await contract.oracle());
  } catch (e) {
    console.error('Error setting oracle:', e.message || e);
    process.exit(1);
  }
})();
