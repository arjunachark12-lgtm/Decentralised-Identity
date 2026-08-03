// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ISchemaRegistry {
    event SchemaAdded(bytes32 indexed schemaHash, string name, uint256 timestamp);
    event SchemaRemoved(bytes32 indexed schemaHash, uint256 timestamp);

    error ZeroSchemaHash();
    error SchemaAlreadyExists(bytes32 schemaHash);
    error SchemaNotFound(bytes32 schemaHash);
    error EmptySchemaName();

    function addSchema(bytes32 schemaHash, string calldata name) external;
    function removeSchema(bytes32 schemaHash) external;
    function isSchemaValid(bytes32 schemaHash) external view returns (bool);
    function getSchemaName(bytes32 schemaHash) external view returns (string memory);
}
