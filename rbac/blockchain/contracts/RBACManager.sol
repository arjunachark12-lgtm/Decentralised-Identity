// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IRBACManager} from "./interfaces/IRBACManager.sol";

contract RBACManager is IRBACManager, AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant REGISTRY_MANAGER_ROLE = keccak256("REGISTRY_MANAGER_ROLE");
    bytes32 public constant CREDENTIAL_ADMIN_ROLE = keccak256("CREDENTIAL_ADMIN_ROLE");
    bytes32 public constant DID_ADMIN_ROLE = keccak256("DID_ADMIN_ROLE");

    mapping(address => bytes32[]) private _accountRoles;
    mapping(address => mapping(bytes32 => uint256)) private _accountRoleIndex;

    constructor(address initialAdmin) {
        if (initialAdmin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    }

    modifier onlyRoleAdmin(bytes32 role) {
        bytes32 adminRole = getRoleAdmin(role);
        if (!hasRole(adminRole, msg.sender)) {
            revert UnauthorizedRoleAssignment(msg.sender, role);
        }
        _;
    }

    function _grantRole(bytes32 role, address account) internal override {
        if (_accountRoleIndex[account][role] == 0) {
            _accountRoles[account].push(role);
            _accountRoleIndex[account][role] = _accountRoles[account].length;
        }
        super._grantRole(role, account);
    }

    function _revokeRole(bytes32 role, address account) internal override {
        uint256 index = _accountRoleIndex[account][role];
        if (index > 0) {
            uint256 arrayIndex = index - 1;
            uint256 lastIndex = _accountRoles[account].length - 1;
            if (arrayIndex != lastIndex) {
                bytes32 lastRole = _accountRoles[account][lastIndex];
                _accountRoles[account][arrayIndex] = lastRole;
                _accountRoleIndex[account][lastRole] = index;
            }
            _accountRoles[account].pop();
            delete _accountRoleIndex[account][role];
        }
        super._revokeRole(role, account);
    }

    function isAdmin(address account) external view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }

    function getAccountRoles(address account) external view returns (bytes32[] memory) {
        return _accountRoles[account];
    }

    function grantRole(bytes32 role, address account)
        public
        override
        onlyRole(getRoleAdmin(role))
    {
        if (hasRole(role, account)) revert RoleNotHeld(account, role);
        _grantRole(role, account);
        emit RoleGranted(role, account, msg.sender);
    }

    function revokeRole(bytes32 role, address account)
        public
        override
        onlyRole(getRoleAdmin(role))
    {
        if (!hasRole(role, account)) revert RoleNotHeld(account, role);
        _revokeRole(role, account);
        emit RoleRevoked(role, account, msg.sender);
    }

    function renounceRole(bytes32 role) external {
        address account = msg.sender;
        if (!hasRole(role, account)) revert RoleNotHeld(account, role);
        _revokeRole(role, account);
        emit RoleRevoked(role, account, account);
    }

    function batchGrantRoles(bytes32[] calldata roles, address[] calldata accounts) external {
        if (roles.length != accounts.length) {
            revert ArrayLengthMismatch(roles.length, accounts.length);
        }
        for (uint256 i = 0; i < roles.length; i++) {
            this.grantRole(roles[i], accounts[i]);
        }
    }
}