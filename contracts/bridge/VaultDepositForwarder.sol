// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {AcrossMessageHandler} from "../interfaces/across/SpokePoolMessageHandler.sol";
import {ReentrancyGuard} from "../utils/ReentrancyGuard.sol";

interface IERC20Like {
  function approve(address spender, uint256 amount) external returns (bool);

  function transfer(address to, uint256 amount) external returns (bool);

  function balanceOf(address account) external view returns (uint256);
}

interface IEasySwapperV2Like {
  function deposit(
    address vault,
    address depositAsset,
    uint256 amount,
    uint256 expectedAmountReceived
  ) external returns (uint256 liquidityMinted);
}

interface IReferralRegistryLike {
  function setTraderReferralCode(address vault, address trader, bytes32 code) external;
}

/// @notice Across V3 destination handler that forwards bridged deposits into a dHEDGE vault.
/// @dev Must be called by Across SpokePool via handleV3AcrossMessage.
contract VaultDepositForwarder is AcrossMessageHandler, ReentrancyGuard {
  address public immutable SPOKE_POOL;
  address public immutable EASY_SWAPPER_V2;
  address public immutable REFERRAL_REGISTRY;
  uint256 public immutable MIN_QUALIFYING_DEPOSIT;

  event AcrossDepositForwarded(
    address indexed vault,
    address indexed recipient,
    address indexed tokenSent,
    uint256 amountIn,
    uint256 sharesOut,
    bytes32 referralCode
  );

  constructor(address _spokePool, address _easySwapperV2, address _referralRegistry, uint256 _minQualifyingDeposit) {
    require(_spokePool != address(0), "invalid spoke pool");
    require(_easySwapperV2 != address(0), "invalid easyswapper");
    SPOKE_POOL = _spokePool;
    EASY_SWAPPER_V2 = _easySwapperV2;
    REFERRAL_REGISTRY = _referralRegistry;
    MIN_QUALIFYING_DEPOSIT = _minQualifyingDeposit;
  }

  function handleV3AcrossMessage(
    address tokenSent,
    uint256 amount,
    address, // relayer (unused)
    bytes calldata message
  ) external override nonReentrant {
    require(msg.sender == SPOKE_POOL, "not spoke pool");
    require(tokenSent != address(0), "invalid token");
    require(amount >= MIN_QUALIFYING_DEPOSIT, "deposit too small");

    (address vault, address recipient, uint256 minShares, bytes32 referralCode) = _decodeMessage(message);
    require(vault != address(0), "invalid vault");
    require(recipient != address(0), "invalid recipient");

    _safeApprove(tokenSent, EASY_SWAPPER_V2, 0);
    _safeApprove(tokenSent, EASY_SWAPPER_V2, amount);

    uint256 sharesBefore = IERC20Like(vault).balanceOf(address(this));
    IEasySwapperV2Like(EASY_SWAPPER_V2).deposit(vault, tokenSent, amount, minShares);
    uint256 sharesAfter = IERC20Like(vault).balanceOf(address(this));
    require(sharesAfter >= sharesBefore, "invalid shares delta");
    uint256 sharesMinted = sharesAfter - sharesBefore;

    require(sharesMinted > 0, "no shares minted");
    _safeTransfer(vault, recipient, sharesMinted);

    if (REFERRAL_REGISTRY != address(0) && referralCode != bytes32(0)) {
      IReferralRegistryLike(REFERRAL_REGISTRY).setTraderReferralCode(vault, recipient, referralCode);
    }

    emit AcrossDepositForwarded(vault, recipient, tokenSent, amount, sharesMinted, referralCode);
  }

  function _decodeMessage(
    bytes calldata message
  ) internal pure returns (address vault, address recipient, uint256 minShares, bytes32 referralCode) {
    if (message.length == 96) {
      (vault, recipient, minShares) = abi.decode(message, (address, address, uint256));
      return (vault, recipient, minShares, bytes32(0));
    }

    require(message.length == 128, "invalid message");
    (vault, recipient, minShares, referralCode) = abi.decode(message, (address, address, uint256, bytes32));
  }

  function _safeApprove(address token, address spender, uint256 amount) internal {
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(IERC20Like.approve.selector, spender, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "approve failed");
  }

  function _safeTransfer(address token, address to, uint256 amount) internal {
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(IERC20Like.transfer.selector, to, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "transfer failed");
  }
}
