async function main() {
  console.log("global.hre keys:", Object.keys((global as any).hre || {}));
  console.log("ethers exists:", !!(global as any).hre?.ethers);
}
main();
