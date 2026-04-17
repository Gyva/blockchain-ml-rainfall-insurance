require('dotenv').config();
const axios = require('axios');
const ethers = require('ethers');

// ENV variables:
// ORACLE_PRIVATE_KEY, CONTRACT_ADDRESS, PROVIDER_URL, ORACLE_API_URL, THRESHOLD

const {
  ORACLE_PRIVATE_KEY,
  CONTRACT_ADDRESS,
  PROVIDER_URL = 'http://localhost:8545',
  ORACLE_API_URL = 'http://localhost:8000/predict',
  THRESHOLD = '0.5'
} = process.env;

if (!ORACLE_PRIVATE_KEY || !CONTRACT_ADDRESS) {
  console.error('Set ORACLE_PRIVATE_KEY and CONTRACT_ADDRESS in .env');
  process.exit(1);
}

const provider = new ethers.providers.JsonRpcProvider(PROVIDER_URL);
const wallet = new ethers.Wallet(ORACLE_PRIVATE_KEY, provider);

const abi = [
  'function reportDroughtSigned(bool,uint256,bytes)'
];

const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, wallet);

async function checkModelAndSubmit(rainfall_30d, avg_temp) {
  try {
    const res = await axios.post(ORACLE_API_URL, { rainfall_30d, avg_temp });
    const { drought, probability } = res.data;
    console.log('Oracle model returned', res.data);

    const prob = parseFloat(probability ?? 0);
    const threshold = parseFloat(THRESHOLD);
    if (drought || prob >= threshold) {
      const nonce = Date.now();
      const types = ['address', 'bool', 'uint256'];
      const values = [CONTRACT_ADDRESS, drought, nonce];
      const hash = ethers.utils.solidityKeccak256(types, values);
      const sig = await wallet.signMessage(ethers.utils.arrayify(hash));
      console.log('Submitting signed report, nonce=', nonce, 'sig=', sig);
      const tx = await contract.reportDroughtSigned(drought, nonce, sig, { gasLimit: 200000 });
      console.log('Submitted tx', tx.hash);
      await tx.wait();
      console.log('Tx mined');
      return true;
    }

    console.log('No drought detected (prob < threshold)');
    return false;
  } catch (e) {
    console.error('checkModelAndSubmit error', e.message || e);
    return false;
  }
}

// CLI usage: node auto_report.js <rainfall_30d> <avg_temp>
if (require.main === module) {
  const args = process.argv.slice(2);
  const rainfall = args[0] ? parseFloat(args[0]) : 20;
  const temp = args[1] ? parseFloat(args[1]) : 30;
  checkModelAndSubmit(rainfall, temp).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
