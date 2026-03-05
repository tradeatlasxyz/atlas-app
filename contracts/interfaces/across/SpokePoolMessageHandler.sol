// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @notice Interface expected by Across SpokePool destination handlers.
interface AcrossMessageHandler {
  function handleV3AcrossMessage(address tokenSent, uint256 amount, address relayer, bytes calldata message) external;
}
