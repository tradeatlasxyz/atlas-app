// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20TransferFrom {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract MockPoolDepositTarget {
  address public lastRecipient;
  address public lastAsset;
  uint256 public lastAmount;
  uint256 public lastCooldown;
  uint256 public lastShares;

  uint256 public shareMultiplier = 1e12;

  function setShareMultiplier(uint256 _shareMultiplier) external {
    shareMultiplier = _shareMultiplier;
  }

  function depositForWithCustomCooldown(
    address _recipient,
    address _asset,
    uint256 _amount,
    uint256 _cooldown
  ) external returns (uint256 liquidityMinted) {
    IERC20TransferFrom(_asset).transferFrom(msg.sender, address(this), _amount);

    lastRecipient = _recipient;
    lastAsset = _asset;
    lastAmount = _amount;
    lastCooldown = _cooldown;

    liquidityMinted = _amount * shareMultiplier;
    lastShares = liquidityMinted;
  }
}
