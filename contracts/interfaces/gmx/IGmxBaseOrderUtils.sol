// SPDX-License-Identifier: BUSL-1.1

pragma solidity ^0.7.6;
pragma experimental ABIEncoderV2;

import {Order} from "./IGmxOrder.sol";

/**
 * @title IGmxBaseOrderUtils
 * @notice Interface for GMX V2 order creation parameters
 * @dev Updated for NEW ExchangeRouter (0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41)
 *      - selector: 0x8ff7e089 (includes dataList field)
 *      - OLD router (0x900173A66dbD345006C51fA35fA3aB760FcD843b) used selector 0x6996807b (without dataList)
 */
interface IGmxBaseOrderUtils {
  // @dev CreateOrderParams struct used in createOrder to avoid stack
  // too deep errors
  //
  // @param addresses address values
  // @param numbers number values
  // @param orderType for order.orderType
  // @param decreasePositionSwapType for order.decreasePositionSwapType
  // @param isLong for order.isLong
  // @param shouldUnwrapNativeToken for order.shouldUnwrapNativeToken
  // @param autoCancel for order.autoCancel (auto-cancel limit/stop-loss orders)
  // @param referralCode for order.referralCode
  // @param dataList extension data for future features (NEW router only)
  struct CreateOrderParams {
    CreateOrderParamsAddresses addresses;
    CreateOrderParamsNumbers numbers;
    Order.OrderType orderType;
    Order.DecreasePositionSwapType decreasePositionSwapType;
    bool isLong;
    bool shouldUnwrapNativeToken;
    bool autoCancel;
    bytes32 referralCode;
    bytes32[] dataList; // NEW: extension data for GMX V2 (required for 0x8ff7e089 selector)
  }

  struct CreateOrderParamsAddresses {
    address receiver;
    address cancellationReceiver;
    address callbackContract;
    address uiFeeReceiver;
    address market;
    address initialCollateralToken;
    address[] swapPath;
  }

  // @param sizeDeltaUsd for order.sizeDeltaUsd
  // @param triggerPrice for order.triggerPrice
  // @param acceptablePrice for order.acceptablePrice
  // @param executionFee for order.executionFee
  // @param callbackGasLimit for order.callbackGasLimit
  // @param minOutputAmount for order.minOutputAmount
  // @param validFromTime for order.validFromTime (when order becomes valid)
  struct CreateOrderParamsNumbers {
    uint256 sizeDeltaUsd;
    uint256 initialCollateralDeltaAmount;
    uint256 triggerPrice;
    uint256 acceptablePrice;
    uint256 executionFee;
    uint256 callbackGasLimit;
    uint256 minOutputAmount;
    uint256 validFromTime;
  }
}
