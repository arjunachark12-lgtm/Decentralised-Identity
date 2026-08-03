import * as fs from "fs";
import * as path from "path";
import * as snarkjs from "snarkjs";

async function main() {
  console.log("=================================================");
  console.log("  Task 4: Generate ZK Proof");
  console.log("=================================================\n");

  const inputPath = "input.json";
  const wasmPath = "voter_id_js/voter_id.wasm";
  const zkeyPath = "voter_id_final.zkey";
  const vkeyPath = "verification_key.json";

  if (!fs.existsSync(inputPath)) {
      throw new Error("input.json not found. Run generate-input.ts first.");
  }

  const inputSignals = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  
  console.log("1. Generating Witness & Proof via snarkjs...");
  const start = Date.now();
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
      inputSignals,
      wasmPath,
      zkeyPath
  );
  const proofTime = Date.now() - start;
  
  console.log(`✅ Proof Generated in ${proofTime}ms!`);

  // Write proof and publicSignals
  fs.writeFileSync("proof.json", JSON.stringify(proof, null, 2));
  fs.writeFileSync("public.json", JSON.stringify(publicSignals, null, 2));
  
  console.log("2. Verifying Proof Locally...");
  const vKey = JSON.parse(fs.readFileSync(vkeyPath, "utf8"));
  const isValid = await snarkjs.groth16.verify(vKey, publicSignals, proof);
  
  if (isValid) {
      console.log("✅ Local Verification: SUCCESS");
  } else {
      console.error("❌ Local Verification: FAILED");
      process.exit(1);
  }

  console.log("\n=================================================");
  console.log("  Proof Artifacts Saved to:");
  console.log("  - proof.json");
  console.log("  - public.json");
  console.log("=================================================");
  process.exit(0);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
