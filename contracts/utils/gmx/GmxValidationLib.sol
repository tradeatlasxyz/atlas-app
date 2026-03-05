// SPDX-License-Identifier: MIT
pragma solidity 0.7.6;
pragma experimental ABIEncoderV2;

import {IGmxBaseOrderUtils} from "../../interfaces/gmx/IGmxBaseOrderUtils.sol";
import {IGmxDepositUtils} from "../../interfaces/gmx/IGmxDepositUtils.sol";
import {IGmxWithdrawalUtils} from "../../interfaces/gmx/IGmxWithdrawalUtils.sol";
import {IGmxExchangeRouter} from "../../interfaces/gmx/IGmxExchangeRouter.sol";
import {IHasSupportedAsset} from "../../interfaces/IHasSupportedAsset.sol";
import {IGmxDataStore} from "../../interfaces/gmx/IGmxDataStore.sol";
import {TxDataUtils} from "../TxDataUtils.sol";
import {GmxDataStoreLib} from "./GmxDataStoreLib.sol";
import {Order} from "../../interfaces/gmx/IGmxOrder.sol";
import {IGmxReader} from "../../interfaces/gmx/IGmxReader.sol";
import {IGmxMarket} from "../../interfaces/gmx/IGmxMarket.sol";
import {GmxStructs} from "./GmxStructs.sol";
import {GmxAfterTxValidatorLib} from "./GmxAfterTxValidatorLib.sol";

/**
 * @title GmxValidationLib
 * @notice Extracted validation logic to reduce main contract size
 */
library GmxValidationLib {
  using GmxDataStoreLib for IGmxDataStore;

  function getMethod(bytes memory _data) internal pure returns (bytes4 method) {
    assembly {
      method := mload(add(_data, 32))
    }
  }

  function getParams(bytes memory _data) internal pure returns (bytes memory params) {
    params = new bytes(_data.length - 4);
    for (uint256 i = 0; i < _data.length - 4; i++) {
      params[i] = _data[i + 4];
    }
  }

  function validateCreateDepositMulticall(
    address guard,
    address pmLogic,
    GmxStructs.PoolSetting memory ps,
    address to,
    bytes[] memory mc,
    IGmxDataStore ds,
    IGmxReader rd,
    address fr
  ) external view {
    require(mc.length == 4, "len");
    address wnt = ds.wnt();
    address dv = IGmxExchangeRouter(to).depositHandler().depositVault();
    IGmxDepositUtils.CreateDepositParams memory p = abi.decode(
      getParams(mc[3]),
      (IGmxDepositUtils.CreateDepositParams)
    );

    _valSendTx(pmLogic, mc[0], wnt, dv);
    _valSendTx(pmLogic, mc[1], p.initialLongToken, dv);
    _valSendTx(pmLogic, mc[2], p.initialShortToken, dv);

    require(IHasSupportedAsset(pmLogic).isSupportedAsset(p.market), "mkt");
    _valCommon(
      GmxStructs.DepositOrWithdrawalCommonParams({
        receiver: p.receiver,
        callbackContract: p.callbackContract,
        uiFeeReceiver: p.uiFeeReceiver,
        shouldUnwrapNativeToken: p.shouldUnwrapNativeToken,
        longTokenSwapPath: p.longTokenSwapPath,
        shortTokenSwapPath: p.shortTokenSwapPath
      }),
      ps.poolLogic,
      guard,
      fr
    );
    _valDepMkt(pmLogic, p.market, p.initialLongToken, p.initialShortToken, rd, ds);
  }

  function validateCreateWithdrawalMulticall(
    address guard,
    address pmLogic,
    GmxStructs.PoolSetting memory ps,
    address to,
    bytes[] memory mc,
    IGmxDataStore ds,
    IGmxReader rd,
    address fr
  ) external view {
    require(mc.length == 3, "len");
    address wnt = ds.wnt();
    address wv = IGmxExchangeRouter(to).withdrawalHandler().withdrawalVault();
    IGmxWithdrawalUtils.CreateWithdrawalParams memory p = abi.decode(
      getParams(mc[2]),
      (IGmxWithdrawalUtils.CreateWithdrawalParams)
    );

    _valSendTx(pmLogic, mc[0], wnt, wv);
    _valSendTx(pmLogic, mc[1], p.market, wv);
    _valCommon(
      GmxStructs.DepositOrWithdrawalCommonParams({
        receiver: p.receiver,
        callbackContract: p.callbackContract,
        uiFeeReceiver: p.uiFeeReceiver,
        shouldUnwrapNativeToken: p.shouldUnwrapNativeToken,
        longTokenSwapPath: p.longTokenSwapPath,
        shortTokenSwapPath: p.shortTokenSwapPath
      }),
      ps.poolLogic,
      guard,
      fr
    );
    _valWthMkt(pmLogic, p.market, rd, ds);
  }

  function validateCreateOrderMulticall(
    address guard,
    address pmLogic,
    GmxStructs.PoolSetting memory ps,
    address to,
    bytes[] memory mc,
    IGmxDataStore ds,
    IGmxReader rd,
    address fr
  ) external view returns (bool ok) {
    IGmxBaseOrderUtils.CreateOrderParams memory cop;
    uint256 n;
    bytes memory lcd;
    (lcd, n, cop) = GmxAfterTxValidatorLib.decodeCreateOrder(guard, mc);
    address wnt = ds.wnt();
    address ov = IGmxExchangeRouter(to).orderHandler().orderVault();

    if (cop.orderType == Order.OrderType.MarketDecrease) {
      require(n == 2, "len");
      _valSendTx(pmLogic, mc[0], wnt, ov);
      _valOrder(guard, pmLogic, ps, lcd, rd, ds, fr);
      ok = true;
    } else if (cop.orderType == Order.OrderType.MarketIncrease || cop.orderType == Order.OrderType.MarketSwap) {
      require(n == 3, "len");
      _valSendTx(pmLogic, mc[0], wnt, ov);
      _valSendTx(pmLogic, mc[1], cop.addresses.initialCollateralToken, ov);
      _valOrder(guard, pmLogic, ps, lcd, rd, ds, fr);
      ok = true;
    }
  }

  function validateCreateOrderDirect(
    address guard,
    address pmLogic,
    GmxStructs.PoolSetting memory ps,
    bytes memory txd,
    IGmxReader rd,
    IGmxDataStore ds,
    address fr
  ) external view returns (bool ok) {
    _valOrder(guard, pmLogic, ps, txd, rd, ds, fr);
    ok = true;
  }

  function validateSendTokensDirect(address pmLogic, address to, bytes memory txd, IGmxDataStore ds) external view {
    address wnt = ds.wnt();
    address ov = IGmxExchangeRouter(to).orderHandler().orderVault();

    require(getMethod(txd) == IGmxExchangeRouter.sendTokens.selector, "sel");
    (address t, address r) = abi.decode(getParams(txd), (address, address));
    require(IHasSupportedAsset(pmLogic).isSupportedAsset(t), "t1");
    require(r == ov, "r");
    require(t == wnt || IHasSupportedAsset(pmLogic).isSupportedAsset(t), "t2");
  }

  function _valOrder(
    address guard,
    address pmLogic,
    GmxStructs.PoolSetting memory ps,
    bytes memory txd,
    IGmxReader rd,
    IGmxDataStore ds,
    address fr
  ) internal view {
    IGmxBaseOrderUtils.CreateOrderParams memory p = abi.decode(getParams(txd), (IGmxBaseOrderUtils.CreateOrderParams));
    require(p.addresses.receiver == ps.poolLogic, "rcv");
    require(p.addresses.cancellationReceiver == address(0), "crcv");
    require(p.addresses.callbackContract == guard, "cb");
    require(p.addresses.uiFeeReceiver == fr, "fee");
    require(IHasSupportedAsset(pmLogic).isSupportedAsset(p.addresses.initialCollateralToken), "col");
    require(p.decreasePositionSwapType == Order.DecreasePositionSwapType.NoSwap, "swp");
    require(p.shouldUnwrapNativeToken == false, "unwrap");
    // NEW: Restrict dataList to prevent unknown extensions (security measure)
    require(p.dataList.length == 0, "dataList");

    if (p.orderType == Order.OrderType.MarketSwap) {
      require(p.addresses.market == address(0), "mkt");
      require(p.addresses.swapPath.length == 1, "path");
      require(IHasSupportedAsset(pmLogic).isSupportedAsset(p.addresses.swapPath[0]), "path2");
      _valMktTkn(pmLogic, p.addresses.swapPath[0], p.addresses.initialCollateralToken, rd, ds);
    } else {
      require(IHasSupportedAsset(pmLogic).isSupportedAsset(p.addresses.market), "mkt2");
      require(p.addresses.swapPath.length == 0, "path3");
      _valMktTkn(pmLogic, p.addresses.market, p.addresses.initialCollateralToken, rd, ds);
    }
  }

  function _valCommon(
    GmxStructs.DepositOrWithdrawalCommonParams memory c,
    address pl,
    address guard,
    address fr
  ) internal pure {
    require(c.receiver == pl, "rcv");
    require(c.callbackContract == guard, "cb");
    require(c.uiFeeReceiver == fr, "fee");
    require(c.shouldUnwrapNativeToken == false, "unwrap");
    require(c.longTokenSwapPath.length == 0, "lsp");
    require(c.shortTokenSwapPath.length == 0, "ssp");
  }

  function _valMktTkn(address pm, address mkt, address col, IGmxReader rd, IGmxDataStore ds) internal view {
    IGmxMarket.Props memory m = rd.getMarket({_dataStore: ds, _market: mkt});
    require(IHasSupportedAsset(pm).isSupportedAsset(m.longToken), "lt");
    require(IHasSupportedAsset(pm).isSupportedAsset(m.shortToken), "st");
    require((col == m.longToken) || (col == m.shortToken), "col2");
  }

  function _valDepMkt(
    address pm,
    address mkt,
    address ilt,
    address ist,
    IGmxReader rd,
    IGmxDataStore ds
  ) internal view {
    IGmxMarket.Props memory m = rd.getMarket({_dataStore: ds, _market: mkt});
    require(IHasSupportedAsset(pm).isSupportedAsset(m.longToken), "lt");
    require(IHasSupportedAsset(pm).isSupportedAsset(m.shortToken), "st");
    require(ilt == m.longToken, "ilt");
    require(ist == m.shortToken, "ist");
  }

  function _valWthMkt(address pm, address mkt, IGmxReader rd, IGmxDataStore ds) internal view {
    IGmxMarket.Props memory m = rd.getMarket({_dataStore: ds, _market: mkt});
    require(IHasSupportedAsset(pm).isSupportedAsset(m.longToken), "lt");
    require(IHasSupportedAsset(pm).isSupportedAsset(m.shortToken), "st");
  }

  function _valSendTx(address pm, bytes memory txd, address tkn, address rcv) internal view {
    require(getMethod(txd) == IGmxExchangeRouter.sendTokens.selector, "sel");
    (address t, address r) = abi.decode(getParams(txd), (address, address));
    require(IHasSupportedAsset(pm).isSupportedAsset(t), "t1");
    require(t == tkn, "t2");
    require(r == rcv, "r");
  }
}
