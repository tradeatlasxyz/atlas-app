// SPDX-License-Identifier: MIT
pragma solidity 0.7.6;
pragma experimental ABIEncoderV2;

import {SafeMath} from "@openzeppelin/contracts/math/SafeMath.sol";
import "hardhat/console.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/SafeCast.sol";
import {IGmxExchangeRouter} from "../../../interfaces/gmx/IGmxExchangeRouter.sol";
import {IHasAssetInfo} from "../../../interfaces/IHasAssetInfo.sol";
import {IPoolLogic} from "../../../interfaces/IPoolLogic.sol";
import {ITransactionTypes} from "../../../interfaces/ITransactionTypes.sol";
import {IGmxDataStore} from "../../../interfaces/gmx/IGmxDataStore.sol";
import {TxDataUtils} from "../../../utils/TxDataUtils.sol";
import {ITxTrackingGuard} from "../../../interfaces/guards/ITxTrackingGuard.sol";
import {GmxDataStoreLib} from "../../../utils/gmx/GmxDataStoreLib.sol";
import {Order} from "../../../interfaces/gmx/IGmxOrder.sol";
import {IGmxReader} from "../../../interfaces/gmx/IGmxReader.sol";
import {IGmxExchangeRouterContractGuard} from "../../../interfaces/gmx/IGmxExchangeRouterContractGuard.sol";
import {IGmxEvent} from "../../../interfaces/gmx/IGmxEvent.sol";
import {IGmxDeposit} from "../../../interfaces/gmx/IGmxDeposit.sol";
import {IGmxWithdrawal} from "../../../interfaces/gmx/IGmxWithdrawal.sol";
import {GmxAfterTxValidatorLib} from "../../../utils/gmx/GmxAfterTxValidatorLib.sol";
import {GmxAfterExcutionLib} from "../../../utils/gmx/GmxAfterExcutionLib.sol";
import {IGmxReferralStorage} from "../../../interfaces/gmx/IGmxReferralStorage.sol";
import {SlippageAccumulator} from "../../../utils/SlippageAccumulator.sol";
import {DhedgeNftTrackerStorage} from "../../../utils/tracker/DhedgeNftTrackerStorage.sol";
import {GmxStructs} from "../../../utils/gmx/GmxStructs.sol";
import {GmxHelperLib} from "../../../utils/gmx/GmxHelperLib.sol";
import {GmxValidationLib} from "../../../utils/gmx/GmxValidationLib.sol";
import {IHasSupportedAsset} from "../../../interfaces/IHasSupportedAsset.sol";

/**
 * @title GmxExchangeRouterContractGuardV2
 * @notice Upgradeable GMX guard with admin-controlled whitelist AND auto-whitelist mode
 * @dev Key features:
 *   - Manual whitelist: addWhitelistedPool/removeWhitelistedPool
 *   - Auto-whitelist: pools from approved factories auto-whitelisted with default asset
 *   - Ownership: transferOwnership for admin control
 */
contract GmxExchangeRouterContractGuardV2 is
  TxDataUtils,
  ITxTrackingGuard,
  ITransactionTypes,
  IGmxExchangeRouterContractGuard
{
  using SafeMath for uint256;
  using SafeCast for uint256;
  using GmxDataStoreLib for IGmxDataStore;

  // Storage
  address public override gmxExchangeRouter;
  address public override feeReceiver;
  IGmxDataStore public override dataStore;
  IGmxReader public override reader;
  IGmxReferralStorage public override referralStorage;
  SlippageAccumulator public override slippageAccumulator;
  DhedgeNftTrackerStorage public override nftTracker;
  bool public override isTxTrackingGuard;
  bool private _init;
  address private _owner;

  // Manual whitelist
  mapping(address => GmxStructs.PoolSetting) private _pools;
  mapping(address => GmxStructs.VirtualTokenOracleSetting) public virtualTokenOracleSettings;

  // Auto-whitelist: approved factories -> default withdrawal asset
  mapping(address => address) public approvedFactories; // factory => defaultWithdrawalAsset (0 = not approved)
  bool public autoWhitelistEnabled;

  event OwnershipTransferred(address indexed prev, address indexed next);
  event PoolAdded(address indexed pool, address asset);
  event PoolRemoved(address indexed pool);
  event FactoryApproved(address indexed factory, address defaultWithdrawalAsset);
  event FactoryRemoved(address indexed factory);
  event AutoWhitelistToggled(bool enabled);

  modifier onlyOwner() {
    require(msg.sender == _owner, "!owner");
    _;
  }
  modifier initializer() {
    require(!_init, "init");
    _;
    _init = true;
  }

  function initialize(
    GmxStructs.GmxContractGuardConfig memory cfg,
    GmxStructs.PoolSetting[] memory pools,
    GmxStructs.VirtualTokenOracleSetting[] memory vtos,
    address sa,
    address nt,
    address own
  ) external initializer {
    require(own != address(0) && cfg.gmxExchangeRouter != address(0), "0");
    _owner = own;
    isTxTrackingGuard = true;
    gmxExchangeRouter = cfg.gmxExchangeRouter;
    feeReceiver = cfg.feeReceiver;
    dataStore = IGmxDataStore(cfg.dataStore);
    reader = IGmxReader(cfg.reader);
    referralStorage = IGmxReferralStorage(cfg.referralStorage);
    nftTracker = DhedgeNftTrackerStorage(nt);
    slippageAccumulator = SlippageAccumulator(sa);
    autoWhitelistEnabled = false; // Start with manual mode
    for (uint256 i; i < pools.length; ++i) _addPool(pools[i]);
    for (uint256 i; i < vtos.length; ++i) virtualTokenOracleSettings[vtos[i].virtualToken] = vtos[i];
  }

  // ========== OWNER FUNCTIONS ==========

  function owner() external view returns (address) {
    return _owner;
  }

  function transferOwnership(address n) external onlyOwner {
    require(n != address(0), "0");
    emit OwnershipTransferred(_owner, n);
    _owner = n;
  }

  // ========== MANUAL WHITELIST ==========

  function addWhitelistedPool(GmxStructs.PoolSetting memory p) external onlyOwner {
    _addPool(p);
  }

  function addWhitelistedPools(GmxStructs.PoolSetting[] memory ps) external onlyOwner {
    for (uint256 i; i < ps.length; ++i) _addPool(ps[i]);
  }

  function removeWhitelistedPool(address p) external onlyOwner {
    require(_pools[p].poolLogic != address(0), "!pool");
    delete _pools[p];
    emit PoolRemoved(p);
  }

  function _addPool(GmxStructs.PoolSetting memory p) internal {
    require(p.poolLogic != address(0) && p.withdrawalAsset != address(0), "0");
    require(IHasAssetInfo(IPoolLogic(p.poolLogic).factory()).isValidAsset(p.withdrawalAsset), "asset");
    _pools[p.poolLogic] = p;
    emit PoolAdded(p.poolLogic, p.withdrawalAsset);
  }

  // ========== AUTO-WHITELIST ==========

  /**
   * @notice Enable/disable auto-whitelist mode
   * @param enabled True to enable auto-whitelist for approved factories
   */
  function setAutoWhitelistEnabled(bool enabled) external onlyOwner {
    autoWhitelistEnabled = enabled;
    emit AutoWhitelistToggled(enabled);
  }

  /**
   * @notice Approve a factory for auto-whitelist
   * @param factory The factory address to approve
   * @param defaultWithdrawalAsset The default withdrawal asset for pools from this factory
   */
  function approveFactory(address factory, address defaultWithdrawalAsset) external onlyOwner {
    require(factory != address(0), "!factory");
    require(defaultWithdrawalAsset != address(0), "!asset");
    require(IHasAssetInfo(factory).isValidAsset(defaultWithdrawalAsset), "invalid asset");
    approvedFactories[factory] = defaultWithdrawalAsset;
    emit FactoryApproved(factory, defaultWithdrawalAsset);
  }

  /**
   * @notice Remove a factory from auto-whitelist
   * @param factory The factory address to remove
   */
  function removeApprovedFactory(address factory) external onlyOwner {
    require(approvedFactories[factory] != address(0), "!approved");
    delete approvedFactories[factory];
    emit FactoryRemoved(factory);
  }

  // ========== WHITELIST LOOKUP (supports both manual and auto) ==========

  /**
   * @notice Get pool whitelist setting (manual or auto-generated)
   * @param p The pool address to check
   * @return Pool setting (poolLogic, withdrawalAsset)
   */
  function dHedgePoolsWhitelist(address p) public view override returns (GmxStructs.PoolSetting memory) {
    // First check manual whitelist
    if (_pools[p].poolLogic != address(0)) {
      return _pools[p];
    }

    // If auto-whitelist is enabled, check if pool's factory is approved
    if (autoWhitelistEnabled && p != address(0)) {
      try IPoolLogic(p).factory() returns (address factory) {
        address defaultAsset = approvedFactories[factory];
        if (defaultAsset != address(0)) {
          // Auto-generate pool setting
          return GmxStructs.PoolSetting({poolLogic: p, withdrawalAsset: defaultAsset});
        }
      } catch {
        // Not a valid pool (factory() call failed), return empty setting below
        // This is expected for non-pool addresses
        return GmxStructs.PoolSetting({poolLogic: address(0), withdrawalAsset: address(0)});
      }
    }

    // Return empty setting (not whitelisted)
    return GmxStructs.PoolSetting({poolLogic: address(0), withdrawalAsset: address(0)});
  }

  /**
   * @notice Check if a pool is whitelisted (either manually or via auto-whitelist)
   * @param p The pool address to check
   * @return True if whitelisted
   */
  function isPoolWhitelisted(address p) external view returns (bool) {
    return dHedgePoolsWhitelist(p).poolLogic != address(0);
  }

  // ========== OTHER SETTINGS ==========

  function setVirtualTokenOracleSettings(GmxStructs.VirtualTokenOracleSetting[] memory s) external onlyOwner {
    for (uint256 i; i < s.length; ++i) virtualTokenOracleSettings[s[i].virtualToken] = s[i];
  }

  // ========== GUARD FUNCTIONS ==========

  function txGuard(address pm, address to, bytes memory d) external view override returns (uint16 tt, bool) {
    console.log("txGuard: to=%s sender=%s", to, msg.sender);
    (bytes4 m, bytes memory p, address pl, GmxStructs.PoolSetting memory ps) = GmxAfterTxValidatorLib
      .validateTxGuardParams(address(this), pm, d);
    console.logBytes4(m);

    if (m == IGmxExchangeRouter.multicall.selector) {
      console.log("branch: multicall");
      bytes[] memory mc = abi.decode(p, (bytes[]));
      require(mc.length > 0, "mc");
      m = getMethod(mc[mc.length - 1]);
      console.logBytes4(m);
      if (m == IGmxExchangeRouter.createDeposit.selector) {
        console.log("sub: createDeposit");
        GmxValidationLib.validateCreateDepositMulticall(address(this), pm, ps, to, mc, dataStore, reader, feeReceiver);
        tt = uint16(TransactionType.GmxMulticall);
      } else if (m == IGmxExchangeRouter.createWithdrawal.selector) {
        console.log("sub: createWithdrawal");
        GmxValidationLib.validateCreateWithdrawalMulticall(
          address(this),
          pm,
          ps,
          to,
          mc,
          dataStore,
          reader,
          feeReceiver
        );
        tt = uint16(TransactionType.GmxMulticall);
      } else if (m == IGmxExchangeRouter.createOrder.selector) {
        console.log("sub: createOrder");
        require(
          GmxValidationLib.validateCreateOrderMulticall(address(this), pm, ps, to, mc, dataStore, reader, feeReceiver),
          "order"
        );
        tt = uint16(TransactionType.GmxMulticall);
      }
    } else if (m == IGmxExchangeRouter.sendTokens.selector) {
      console.log("branch: sendTokens");
      GmxValidationLib.validateSendTokensDirect(pm, to, d, dataStore);
      tt = uint16(TransactionType.GmxMulticall);
    } else if (m == IGmxExchangeRouter.createOrder.selector) {
      console.log("branch: createOrder");
      require(GmxValidationLib.validateCreateOrderDirect(address(this), pm, ps, d, reader, dataStore, feeReceiver), "order");
      tt = uint16(TransactionType.GmxMulticall);
    } else if (m == IGmxExchangeRouter.claimFundingFees.selector) {
      console.log("branch: claimFundingFees");
      (address[] memory mkts, address[] memory tkns, address rcv) = abi.decode(p, (address[], address[], address));
      GmxHelperLib.checkMarketsAndTokensSupportedForClaiming(address(this), pm, tkns, mkts);
      require(rcv == pl, "rcv");
      tt = uint16(TransactionType.GmxClaimFundingFees);
    } else if (m == IGmxExchangeRouter.claimCollateral.selector) {
      console.log("branch: claimCollateral");
      (address[] memory mkts, address[] memory tkns, , address rcv) = abi.decode(
        p,
        (address[], address[], uint256[], address)
      );
      GmxHelperLib.checkMarketsAndTokensSupportedForClaiming(address(this), pm, tkns, mkts);
      require(rcv == pl, "rcv");
      tt = uint16(TransactionType.GmxClaimCollateral);
    } else if (m == IGmxExchangeRouter.cancelOrder.selector) {
      console.log("branch: cancelOrder");
      GmxHelperLib.validateCancelOrder(address(this), pm, p);
      tt = uint16(TransactionType.GmxCancelOrder);
    } else if (m == IGmxExchangeRouter.cancelDeposit.selector) {
      console.log("branch: cancelDeposit");
      GmxHelperLib.validateCancelDeposit(address(this), pm, p);
      tt = uint16(TransactionType.GmxCancelDeposit);
    } else if (m == IGmxExchangeRouter.cancelWithdrawal.selector) {
      console.log("branch: cancelWithdrawal");
      tt = uint16(TransactionType.GmxCancelWithdrawal);
      require(IHasSupportedAsset(pm).isSupportedAsset(dataStore.wnt()), "wnt");
    }
    return (tt, false);
  }

  function afterTxGuard(address pm, address to, bytes memory d) public override {
    GmxAfterTxValidatorLib.afterTxGuardCheck(address(this), pm, to, d);
  }

  function afterOrderExecution(bytes32, Order.Props memory o, IGmxEvent.EventLogData memory e) external override {
    GmxAfterExcutionLib.afterOrderExecutionCallback({
      order: o,
      to: gmxExchangeRouter,
      eventData: e,
      exchangeRouterContractGuard: address(this)
    });
  }

  function afterDepositExecution(
    bytes32,
    IGmxDeposit.Props memory d,
    IGmxEvent.EventLogData memory e
  ) external override {
    GmxAfterExcutionLib.afterDepositExecutionCallback({
      deposit: d,
      to: gmxExchangeRouter,
      eventData: e,
      exchangeRouterContractGuard: address(this)
    });
  }

  function afterWithdrawalExecution(
    bytes32,
    IGmxWithdrawal.Props memory w,
    IGmxEvent.EventLogData memory e
  ) external override {
    GmxAfterExcutionLib.afterWithdrawalExecutionCallback({
      withdrawal: w,
      to: gmxExchangeRouter,
      eventData: e,
      exchangeRouterContractGuard: address(this)
    });
  }

  function getVirtualTokenOracleSettings(
    address v
  ) external view override returns (GmxStructs.VirtualTokenOracleSetting memory) {
    return virtualTokenOracleSettings[v];
  }
}
