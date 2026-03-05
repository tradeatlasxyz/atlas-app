// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {ReentrancyGuard} from "../utils/ReentrancyGuard.sol";

interface IERC20Like {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);

  function approve(address spender, uint256 amount) external returns (bool);

  function balanceOf(address account) external view returns (uint256);
}

interface IPoolLogicLike {
  function withdraw(uint256 _fundTokenAmount) external;
}

interface IAcrossSpokePoolLike {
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
  ) external payable;
}

contract VaultWithdrawAndBridge is ReentrancyGuard {
  address public immutable SPOKE_POOL;
  address public immutable USDC_ARBITRUM;
  address public immutable USDC_BASE;
  uint256 public immutable DESTINATION_CHAIN_ID;

  event WithdrawAndBridge(
    address indexed vault,
    address indexed user,
    address indexed baseRecipient,
    uint256 shareAmount,
    uint256 usdcOut,
    uint256 bridgeOutputAmount
  );

  struct BridgeQuote {
    uint256 outputAmount;
    uint32 quoteTimestamp;
    uint32 fillDeadline;
  }

  constructor(address _spokePool, address _usdcArbitrum, address _usdcBase, uint256 _destinationChainId) {
    require(_spokePool != address(0), "invalid spoke pool");
    require(_usdcArbitrum != address(0), "invalid usdc arb");
    require(_usdcBase != address(0), "invalid usdc base");
    require(_destinationChainId > 0, "invalid destination");

    SPOKE_POOL = _spokePool;
    USDC_ARBITRUM = _usdcArbitrum;
    USDC_BASE = _usdcBase;
    DESTINATION_CHAIN_ID = _destinationChainId;
  }

  function withdrawAndBridge(
    address vault,
    uint256 shareAmount,
    address baseRecipient,
    uint256 minUsdcOut,
    uint256 bridgeOutputAmount,
    uint32 quoteTimestamp,
    uint32 fillDeadline
  ) external nonReentrant {
    require(vault != address(0), "invalid vault");
    require(baseRecipient != address(0), "invalid recipient");
    require(shareAmount > 0, "invalid shares");
    require(fillDeadline > quoteTimestamp, "invalid deadline");

    _safeTransferFrom(vault, msg.sender, address(this), shareAmount);
    uint256 usdcOut = _withdrawUsdc(vault, shareAmount);

    require(usdcOut >= minUsdcOut, "withdraw slippage");
    require(bridgeOutputAmount > 0 && bridgeOutputAmount <= usdcOut, "invalid bridge output");

    BridgeQuote memory quote = BridgeQuote({outputAmount: bridgeOutputAmount, quoteTimestamp: quoteTimestamp, fillDeadline: fillDeadline});
    _bridgeToBase(baseRecipient, usdcOut, quote);

    emit WithdrawAndBridge(vault, msg.sender, baseRecipient, shareAmount, usdcOut, bridgeOutputAmount);
  }

  function _withdrawUsdc(address vault, uint256 shareAmount) internal returns (uint256 usdcOut) {
    uint256 usdcBefore = IERC20Like(USDC_ARBITRUM).balanceOf(address(this));
    IPoolLogicLike(vault).withdraw(shareAmount);
    uint256 usdcAfter = IERC20Like(USDC_ARBITRUM).balanceOf(address(this));
    require(usdcAfter >= usdcBefore, "invalid usdc delta");
    return usdcAfter - usdcBefore;
  }

  function _bridgeToBase(address baseRecipient, uint256 usdcOut, BridgeQuote memory quote) internal {
    _safeApprove(USDC_ARBITRUM, SPOKE_POOL, 0);
    _safeApprove(USDC_ARBITRUM, SPOKE_POOL, usdcOut);

    IAcrossSpokePoolLike(SPOKE_POOL).depositV3(
      address(this),
      baseRecipient,
      USDC_ARBITRUM,
      USDC_BASE,
      usdcOut,
      quote.outputAmount,
      DESTINATION_CHAIN_ID,
      address(0),
      quote.quoteTimestamp,
      quote.fillDeadline,
      0,
      bytes("")
    );
  }

  function _safeTransferFrom(address token, address from, address to, uint256 amount) internal {
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(IERC20Like.transferFrom.selector, from, to, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "transferFrom failed");
  }

  function _safeApprove(address token, address spender, uint256 amount) internal {
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(IERC20Like.approve.selector, spender, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "approve failed");
  }
}
