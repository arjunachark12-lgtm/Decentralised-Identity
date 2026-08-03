const fs = require('fs');
const path = require('path');

const contracts = [
  'IdentityRegistry.sol/IdentityRegistry.json',
  'DIDRegistry.sol/DIDRegistry.json',
  'CredentialManager.sol/CredentialManager.json',
  'SchemaRegistry.sol/SchemaRegistry.json',
  'TrustedIssuerRegistry.sol/TrustedIssuerRegistry.json',
  'CredentialVerifier.sol/CredentialVerifier.json'
];

const sourceDir = path.join(__dirname, '../../blockchain/artifacts/contracts');
const targetDir = path.join(__dirname, '../src/config/abis');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

let indexExports = '';

contracts.forEach(contract => {
  const sourcePath = path.join(sourceDir, contract);
  const fileName = path.basename(contract);
  const targetPath = path.join(targetDir, fileName);
  
  if (fs.existsSync(sourcePath)) {
    fs.copyFileSync(sourcePath, targetPath);
    console.log(`Copied ${fileName}`);
    const name = fileName.replace('.json', '');
    indexExports += `export { abi as ${name}ABI } from './${fileName}';\n`;
  } else {
    console.error(`Could not find ${sourcePath}`);
  }
});

fs.writeFileSync(path.join(targetDir, 'index.ts'), indexExports);
console.log('Generated src/config/abis/index.ts');

// Also copy deployed addresses
const addrSource = path.join(__dirname, '../../blockchain/config/deployedAddresses.ts');
const addrTarget = path.join(__dirname, '../src/config/deployedAddresses.ts');
if (fs.existsSync(addrSource)) {
  fs.copyFileSync(addrSource, addrTarget);
  console.log('Copied deployedAddresses.ts');
}
