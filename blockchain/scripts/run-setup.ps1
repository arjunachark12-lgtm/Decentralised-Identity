Write-Host "1. Powers of Tau (new)..."
npx snarkjs powersoftau new bn128 13 pot13_0000.ptau -v

Write-Host "2. Powers of Tau (contribute)..."
echo "random123" | npx snarkjs powersoftau contribute pot13_0000.ptau pot13_0001.ptau --name="First" -v

Write-Host "3. Phase 2..."
npx snarkjs powersoftau prepare phase2 pot13_0001.ptau pot13_final.ptau -v

Write-Host "4. Setup..."
npx snarkjs groth16 setup voter_id.r1cs pot13_final.ptau voter_id_0000.zkey

Write-Host "5. Zkey contribute..."
echo "random456" | npx snarkjs zkey contribute voter_id_0000.zkey voter_id_final.zkey --name="Second" -v

Write-Host "6. Export Verification Key..."
npx snarkjs zkey export verificationkey voter_id_final.zkey verification_key.json

Write-Host "7. Generate Proof..."
npx snarkjs groth16 prove voter_id_final.zkey witness.wtns proof.json public.json

Write-Host "8. Verify Proof..."
npx snarkjs groth16 verify verification_key.json public.json proof.json
