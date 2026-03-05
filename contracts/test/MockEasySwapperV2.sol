// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20TransferFrom {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract MockEasySwapperV2 {
  address public lastVault;
  address public lastAsset;
  uint256 public lastAmount;
  uint256 public lastExpected;
  uint256 public lastShares;

  uint256 public shareMultiplier = 1;

  function setShareMultiplier(uint256 _shareMultiplier) external {
    shareMultiplier = _shareMultiplier;
  }

  function deposit(
    address vault,
    address depositAsset,
    uint256 amount,
    uint256 expectedAmountReceived
  ) external returns (uint256 liquidityMinted) {
    IERC20TransferFrom(depositAsset).transferFrom(msg.sender, address(this), amount);

    lastVault = vault;
    lastAsset = depositAsset;
    lastAmount = amount;
    lastExpected = expectedAmountReceived;

    liquidityMinted = amount * shareMultiplier;
    require(liquidityMinted >= expectedAmountReceived, "high deposit slippage");
    lastShares = liquidityMinted;
  }
}
