import { execSync, spawn } from "child_process";
import * as fs from "fs";

function run(cmd: string) {
    console.log(`\n\x1b[36m> ${cmd}\x1b[0m`);
    try {
        execSync(cmd, { stdio: 'inherit' });
    } catch (error) {
        console.error(`\x1b[31mCommand failed: ${cmd}\x1b[0m`);
        process.exit(1);
    }
}

async function main() {
    console.log("\n=======================================================");
    console.log("🚀 DECENTRALIZED IDENTITY SYSTEM - V2 DEMO PIPELINE 🚀");
    console.log("=======================================================\n");

    const startTime = Date.now();

    // 1. Compile Contracts
    run("npx hardhat compile");

    console.log("\n\x1b[33m--- STARTING LOCAL BLOCKCHAIN ---\x1b[0m");
    const nodeProcess = spawn("npx", ["hardhat", "node"], { shell: true, stdio: 'ignore' });
    
    // Wait for the node to be fully ready
    await new Promise(resolve => setTimeout(resolve, 5000));

    try {
        // 2. Deploy Infrastructure & Bootstrap
        console.log("\n\x1b[33m--- PHASE 1: DEPLOYMENT & BOOTSTRAPPING ---\x1b[0m");
        const t0 = Date.now();
        run("npx hardhat run scripts/deploy-full.ts --network localhost");
        const tDeploy = Date.now() - t0;

        // 3. Issue Credential
        console.log("\n\x1b[33m--- PHASE 2: CREDENTIAL ISSUANCE ---\x1b[0m");
        const t1 = Date.now();
        run("npx hardhat run scripts/issue-voter-id.ts --network localhost");
        const tIssue = Date.now() - t1;

        // 4. Generate Proof
        console.log("\n\x1b[33m--- PHASE 3: ZK PROOF GENERATION ---\x1b[0m");
        run("npx ts-node scripts/generate-input.ts");
        
        const t2 = Date.now();
        fs.writeFileSync("voter_id_js/package.json", '{"type": "commonjs"}');
        run("node voter_id_js/generate_witness.js voter_id_js/voter_id.wasm input.json witness.wtns");
        const tWitness = Date.now() - t2;

        const t3 = Date.now();
        run("npx hardhat run scripts/generate-proof.ts");
        const tProof = Date.now() - t3;

        // 5. Verify On-Chain & Replay Attack Test
        console.log("\n\x1b[33m--- PHASE 4: ON-CHAIN VERIFICATION & REPLAY ---\x1b[0m");
        const t4 = Date.now();
        run("npx hardhat run scripts/verify-proof.ts --network localhost");
        const tVerify = Date.now() - t4;

        // 6. Negative Tests
        console.log("\n\x1b[33m--- PHASE 5: NEGATIVE TEST SUITE ---\x1b[0m");
        run("npx hardhat run scripts/negative-tests.ts --network localhost");

        // 7. Performance Metrics
        console.log("\n=======================================================");
        console.log("📊 PERFORMANCE METRICS (Task 8)");
        console.log("=======================================================");
        console.log(`Deployment Time:       ${tDeploy} ms`);
        console.log(`Issuance Time:         ${tIssue} ms`);
        console.log(`Witness Gen Time:      ${tWitness} ms`);
        console.log(`Proof Gen Time:        ${tProof} ms`);
        console.log(`Verification Pipeline: ${tVerify} ms`);
        console.log(`Total E2E Pipeline:    ${Date.now() - startTime} ms`);
        console.log("=======================================================\n");

        console.log("✅ DEMO COMPLETED SUCCESSFULLY!");
    } finally {
        nodeProcess.kill();
    }
}

main().catch(console.error);
