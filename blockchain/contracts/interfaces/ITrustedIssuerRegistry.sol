// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ITrustedIssuerRegistry {
    event IssuerAdded(address indexed issuer, string name, uint256 timestamp);
    event IssuerRemoved(address indexed issuer, uint256 timestamp);
    event IssuerSchemasUpdated(address indexed issuer, bytes32[] schemas, uint256 timestamp);

    error ZeroAddress();
    error IssuerAlreadyExists(address issuer);
    error IssuerNotFound(address issuer);
    error EmptyIssuerName();

    function addIssuer(address issuer, string calldata name, uint256 issuerKeyHash, bytes32[] calldata supportedSchemas) external;
    function updateIssuerSchemas(address issuer, bytes32[] calldata supportedSchemas) external;
    function removeIssuer(address issuer) external;
    
    function isIssuerTrustedForSchema(address issuer, bytes32 schemaHash) external view returns (bool);
    function getIssuerName(address issuer) external view returns (string memory);
    function getIssuerKeyHash(address issuer) external view returns (uint256);
}
