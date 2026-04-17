import hre from "hardhat";
import { Wallet } from "ethers";

async function main() {
  const deployer = (await hre.ethers.getSigners())[0];

  console.log("Deployer:", deployer.address);

  // Create oracle from private key in env var
  console.log("Oracle:", process.env.ORACLE_PRIVATE_KEY);
  const oracle = new Wallet(process.env.ORACLE_PRIVATE_KEY, hre.ethers.provider);

  console.log("Oracle:", oracle.address);


  const Rainfall = await hre.ethers.getContractFactory("RainfallInsurance");

  const rainfall = await Rainfall.deploy(
    oracle.address,
    { value: hre.ethers.parseEther("0.01") }
  );

  await rainfall.waitForDeployment();

  console.log("RainfallInsurance deployed to:", rainfall.target);
}

main().catch(console.error);