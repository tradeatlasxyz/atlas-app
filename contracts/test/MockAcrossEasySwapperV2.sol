// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20TransferFromLike {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

interface IMintableVaultToken {
  function mint(address to, uint256 amount) external;
}

contract MockAcrossEasySwapperV2 {
  bool public shouldRevert;
  uint256 public shareMultiplier = 1;

  address public lastVault;
  address public lastAsset;
  uint256 public lastAmount;
  uint256 public lastExpected;
  address public lastCaller;

  function setShouldRevert(bool _shouldRevert) external {
    shouldRevert = _shouldRevert;
  }

  function setShareMultiplier(uint256 _shareMultiplier) external {
    shareMultiplier = _shareMultiplier;
  }

  function deposit(
    address vault,
    address depositAsset,
    uint256 amount,
    uint256 expectedAmountReceived
  ) external returns (uint256 liquidityMinted) {
    require(!shouldRevert, "mock revert");

    IERC20TransferFromLike(depositAsset).transferFrom(msg.sender, address(this), amount);

    lastVault = vault;
    lastAsset = depositAsset;
    lastAmount = amount;
    lastExpected = expectedAmountReceived;
    lastCaller = msg.sender;

    liquidityMinted = amount * shareMultiplier;
    require(liquidityMinted >= expectedAmountReceived, "high deposit slippage");
    IMintableVaultToken(vault).mint(msg.sender, liquidityMinted);
  }
}
