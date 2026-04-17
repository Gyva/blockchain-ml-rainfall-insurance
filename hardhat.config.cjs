require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

const { SEPOLIA_URL, DEPLOYER_PRIVATE_KEY } = process.env;

if (!SEPOLIA_URL) {
  throw new Error("Missing SEPOLIA_URL in .env");
}

if (!DEPLOYER_PRIVATE_KEY) {
  throw new Error("Missing DEPLOYER_PRIVATE_KEY in .env");
}

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.28",
  networks: {
    sepolia: {
      url:SEPOLIA_URL,
      accounts:[`${DEPLOYER_PRIVATE_KEY}`],
      chainId: 11155111,
    },
  },
};