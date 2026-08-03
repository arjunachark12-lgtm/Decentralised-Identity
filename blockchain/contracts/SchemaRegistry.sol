// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ISchemaRegistry} from "./interfaces/ISchemaRegistry.sol";

/// @title SchemaRegistry
/// @notice Central repository for supported Verifiable Credential schemas.
contract SchemaRegistry is ISchemaRegistry, AccessControl {
    
    struct Schema {
        bool active;
        string name;
    }

    mapping(bytes32 => Schema) private _schemas;

    constructor(address initialAdmin) {
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    }

    function addSchema(bytes32 schemaHash, string calldata name) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (schemaHash == bytes32(0)) revert ZeroSchemaHash();
        if (bytes(name).length == 0) revert EmptySchemaName();
        if (_schemas[schemaHash].active) revert SchemaAlreadyExists(schemaHash);

        _schemas[schemaHash] = Schema({active: true, name: name});
        emit SchemaAdded(schemaHash, name, block.timestamp);
    }

    function removeSchema(bytes32 schemaHash) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!_schemas[schemaHash].active) revert SchemaNotFound(schemaHash);
        
        _schemas[schemaHash].active = false;
        emit SchemaRemoved(schemaHash, block.timestamp);
    }

    function isSchemaValid(bytes32 schemaHash) external view returns (bool) {
        return _schemas[schemaHash].active;
    }

    function getSchemaName(bytes32 schemaHash) external view returns (string memory) {
        if (!_schemas[schemaHash].active) revert SchemaNotFound(schemaHash);
        return _schemas[schemaHash].name;
    }
}
