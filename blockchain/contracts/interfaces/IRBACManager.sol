// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IRBACManager {
    error ZeroAddress();
    error RoleAlreadyHeld(address account, bytes32 role);
    error RoleNotHeld(address account, bytes32 role);
    error UnauthorizedRoleAssignment(address caller, bytes32 role);
    error ArrayLengthMismatch(uint256 addressesLen, uint256 rolesLen);

    function hasRole(bytes32 role, address account) external view returns (bool);
    function getRoleAdmin(bytes32 role) external view returns (bytes32);
    function getAccountRoles(address account) external view returns (bytes32[] memory);
    function isAdmin(address account) external view returns (bool);
    function grantRole(bytes32 role, address account) external;
    function revokeRole(bytes32 role, address account) external;
    function renounceRole(bytes32 role) external;
    function batchGrantRoles(bytes32[] calldata roles, address[] calldata accounts) external;
}
</arg_value>
</write_to_file>