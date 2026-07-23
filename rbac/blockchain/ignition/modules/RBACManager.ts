import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const INITIAL_ADMIN = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const RBACManagerModule = buildModule("RBACManagerModule", (m) => {
  const initialAdmin = m.getParameter("initialAdmin", INITIAL_ADMIN);
  const rbacManager = m.contract("RBACManager", [initialAdmin]);
  return { rbacManager };
});

export default RBACManagerModule;