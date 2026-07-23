// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IRBACManager {
    error UnauthorizedRoleAssignment(address caller, bytes32 role);
    error RoleNotHeld(address account, bytes32 role);
    error ArrayLengthMismatch(uint256 addressesLen, uint256 rolesLen);

    event RoleCreated(bytes32 indexed role, string roleName);
    event RoleGranted(bytes32 indexed role, address indexed account, address indexed grantedBy);
    event RoleRevoked(bytes32 indexed role, address indexed account, address indexed revokedBy);

    function hasRole(bytes32 role, address account) external view returns (bool);
    function getRoleAdmin(bytes32 role) external view returns (bytes32);
    function getAccountRoles(address account) external view returns (bytes32[] memory);
    function isAdmin(address account) external view returns (bool);
    function grantRole(bytes32 role, address account) external;
    function revokeRole(bytes32 role, address account) external;
    function renounceRole(bytes32 role) external;
    function batchGrantRoles(bytes32[] calldata roles, address[] calldata accounts) external;
}