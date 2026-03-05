// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20Like {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);

  function approve(address spender, uint256 amount) external returns (bool);
}

interface IReferralRegistry {
  function setTraderReferralCode(address vault, address trader, bytes32 code) external;

  function frozenCodes(bytes32 code) external view returns (bool);
}

interface IEasySwapperV2 {
  function deposit(
    address vault,
    address depositAsset,
    uint256 amount,
    uint256 expectedAmountReceived
  ) external returns (uint256 liquidityMinted);
}

contract DepositRouter {
  address public referralRegistry;
  uint256 public minQualifyingDeposit;
  address public easySwapperV2;
  address public gov;

  event ReferredDeposit(
    address indexed vault,
    address indexed trader,
    bytes32 indexed referralCode,
    uint256 amount,
    uint256 shares
  );

  event ReferralRegistryUpdated(address indexed previousRegistry, address indexed nextRegistry);
  event GovUpdated(address indexed previousGov, address indexed nextGov);
  event MinQualifyingDepositUpdated(uint256 previousThreshold, uint256 nextThreshold);

  modifier onlyGov() {
    require(msg.sender == gov, "only gov");
    _;
  }

  constructor(address _referralRegistry, address _easySwapperV2, uint256 _minQualifyingDeposit, address _gov) {
    require(_referralRegistry != address(0), "invalid registry");
    require(_easySwapperV2 != address(0), "invalid easyswapper");

    referralRegistry = _referralRegistry;
    minQualifyingDeposit = _minQualifyingDeposit;
    easySwapperV2 = _easySwapperV2;
    gov = _gov == address(0) ? msg.sender : _gov;
  }

  /// @notice Deposit via EasySwapperV2 and optionally bind a referral code.
  function depositWithReferral(
    address _vault,
    address _depositAsset,
    uint256 _amount,
    bytes32 _referralCode,
    uint256 _expectedAmountReceived
  ) external returns (uint256 shares) {
    require(_vault != address(0), "invalid vault");
    require(_depositAsset != address(0), "invalid asset");
    require(_amount > 0, "invalid amount");

    _safeTransferFrom(_depositAsset, msg.sender, address(this), _amount);

    // Some tokens (e.g. USDT-like) require allowance reset before increasing.
    _safeApprove(_depositAsset, easySwapperV2, 0);
    _safeApprove(_depositAsset, easySwapperV2, _amount);

    shares = IEasySwapperV2(easySwapperV2).deposit(_vault, _depositAsset, _amount, _expectedAmountReceived);

    if (_referralCode != bytes32(0) && _amount >= minQualifyingDeposit) {
      require(!IReferralRegistry(referralRegistry).frozenCodes(_referralCode), "code frozen");
      IReferralRegistry(referralRegistry).setTraderReferralCode(_vault, msg.sender, _referralCode);
    }

    emit ReferredDeposit(_vault, msg.sender, _referralCode, _amount, shares);
  }

  function setReferralRegistry(address _nextRegistry) external onlyGov {
    require(_nextRegistry != address(0), "invalid registry");
    emit ReferralRegistryUpdated(referralRegistry, _nextRegistry);
    referralRegistry = _nextRegistry;
  }

  function setMinQualifyingDeposit(uint256 _nextThreshold) external onlyGov {
    require(_nextThreshold > 0, "invalid threshold");
    emit MinQualifyingDepositUpdated(minQualifyingDeposit, _nextThreshold);
    minQualifyingDeposit = _nextThreshold;
  }

  function setGov(address _nextGov) external onlyGov {
    require(_nextGov != address(0), "invalid gov");
    emit GovUpdated(gov, _nextGov);
    gov = _nextGov;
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
