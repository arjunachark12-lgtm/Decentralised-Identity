// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ITrustedIssuerRegistry} from "./interfaces/ITrustedIssuerRegistry.sol";
import {ISchemaRegistry} from "./interfaces/ISchemaRegistry.sol";

/// @title TrustedIssuerRegistry
/// @notice Maps application-level trusted issuers to the credential schemas they are authorized to issue.
contract TrustedIssuerRegistry is ITrustedIssuerRegistry, AccessControl {
    
    struct TrustedIssuer {
        bool active;
        string name;
        uint256 issuerKeyHash;
        bytes32[] supportedSchemas;
    }

    ISchemaRegistry private immutable _schemaRegistry;
    mapping(address => TrustedIssuer) private _issuers;
    // Fast lookup: issuer => schemaHash => allowed
    mapping(address => mapping(bytes32 => bool)) private _issuerSchemaPermissions;

    constructor(address schemaRegistry, address initialAdmin) {
        if (schemaRegistry == address(0)) revert ZeroAddress();
        _schemaRegistry = ISchemaRegistry(schemaRegistry);
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    }

    function addIssuer(
        address issuer, 
        string calldata name, 
        uint256 issuerKeyHash,
        bytes32[] calldata supportedSchemas
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (issuer == address(0)) revert ZeroAddress();
        if (bytes(name).length == 0) revert EmptyIssuerName();
        if (_issuers[issuer].active) revert IssuerAlreadyExists(issuer);

        _issuers[issuer].active = true;
        _issuers[issuer].name = name;
        _issuers[issuer].issuerKeyHash = issuerKeyHash;
        
        _setSchemas(issuer, supportedSchemas);

        emit IssuerAdded(issuer, name, block.timestamp);
        emit IssuerSchemasUpdated(issuer, supportedSchemas, block.timestamp);
    }

    function updateIssuerSchemas(
        address issuer, 
        bytes32[] calldata supportedSchemas
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!_issuers[issuer].active) revert IssuerNotFound(issuer);

        // Clear old schemas from the permission mapping
        bytes32[] memory oldSchemas = _issuers[issuer].supportedSchemas;
        for (uint i = 0; i < oldSchemas.length; i++) {
            _issuerSchemaPermissions[issuer][oldSchemas[i]] = false;
        }

        _setSchemas(issuer, supportedSchemas);

        emit IssuerSchemasUpdated(issuer, supportedSchemas, block.timestamp);
    }

    function removeIssuer(address issuer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (!_issuers[issuer].active) revert IssuerNotFound(issuer);
        
        _issuers[issuer].active = false;
        
        // Clear permissions
        bytes32[] memory oldSchemas = _issuers[issuer].supportedSchemas;
        for (uint i = 0; i < oldSchemas.length; i++) {
            _issuerSchemaPermissions[issuer][oldSchemas[i]] = false;
        }
        delete _issuers[issuer].supportedSchemas;

        emit IssuerRemoved(issuer, block.timestamp);
    }

    function isIssuerTrustedForSchema(address issuer, bytes32 schemaHash) external view returns (bool) {
        if (!_issuers[issuer].active) return false;
        if (!_schemaRegistry.isSchemaValid(schemaHash)) return false;
        return _issuerSchemaPermissions[issuer][schemaHash];
    }

    function getIssuerName(address issuer) external view returns (string memory) {
        if (!_issuers[issuer].active) revert IssuerNotFound(issuer);
        return _issuers[issuer].name;
    }

    function getIssuerKeyHash(address issuer) external view returns (uint256) {
        if (!_issuers[issuer].active) revert IssuerNotFound(issuer);
        return _issuers[issuer].issuerKeyHash;
    }

    function _setSchemas(address issuer, bytes32[] calldata supportedSchemas) internal {
        _issuers[issuer].supportedSchemas = supportedSchemas;
        for (uint i = 0; i < supportedSchemas.length; i++) {
            // Ensure the schema is registered globally before allowing an issuer to use it
            if (!_schemaRegistry.isSchemaValid(supportedSchemas[i])) {
                 revert("SchemaRegistry: Invalid schema");
            }
            _issuerSchemaPermissions[issuer][supportedSchemas[i]] = true;
        }
    }
}
