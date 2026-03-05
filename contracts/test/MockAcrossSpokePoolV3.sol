// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20TransferFromLike {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract MockAcrossSpokePoolV3 {
  address public lastRecipient;
  address public lastInputToken;
  uint256 public lastInputAmount;
  uint256 public lastOutputAmount;
  uint256 public lastDestinationChainId;

  function depositV3(
    address depositor,
    address recipient,
    address inputToken,
    address outputToken,
    uint256 inputAmount,
    uint256 outputAmount,
    uint256 destinationChainId,
    address exclusiveRelayer,
    uint32 quoteTimestamp,
    uint32 fillDeadline,
    uint32 exclusivityDeadline,
    bytes calldata message
  ) external payable {
    require(IERC20TransferFromLike(inputToken).transferFrom(msg.sender, address(this), inputAmount), "transferFrom failed");

    // Keep a minimal state footprint to avoid stack pressure in this mock.
    depositor;
    lastRecipient = recipient;
    lastInputToken = inputToken;
    outputToken;
    lastInputAmount = inputAmount;
    lastOutputAmount = outputAmount;
    lastDestinationChainId = destinationChainId;
    exclusiveRelayer;
    quoteTimestamp;
    fillDeadline;
    exclusivityDeadline;
    message;
  }
}
