// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20Transfer {
  function transfer(address to, uint256 amount) external returns (bool);

  function balanceOf(address account) external view returns (uint256);
}

contract ReferralRewardPool {
  address public immutable rewardToken;
  address public gov;
  uint256 public claimCooldown;

  mapping(address => uint256) public accruedRewards;
  mapping(address => uint256) public lastAccrualAt;
  mapping(address => bool) public isDistributor;

  bool private entered;

  event GovUpdated(address indexed previousGov, address indexed nextGov);
  event DistributorSet(address indexed distributor, bool active);
  event ClaimCooldownUpdated(uint256 previousCooldown, uint256 nextCooldown);
  event RewardAccrued(address indexed referrer, uint256 amount, uint256 totalAccrued);
  event RewardClaimed(address indexed referrer, uint256 amount);

  modifier onlyGov() {
    require(msg.sender == gov, "only gov");
    _;
  }

  modifier onlyDistributor() {
    require(isDistributor[msg.sender], "only distributor");
    _;
  }

  modifier nonReentrant() {
    require(!entered, "reentrant");
    entered = true;
    _;
    entered = false;
  }

  constructor(address _rewardToken, address _gov, uint256 _claimCooldown) {
    require(_rewardToken != address(0), "invalid reward token");

    rewardToken = _rewardToken;
    gov = _gov == address(0) ? msg.sender : _gov;
    claimCooldown = _claimCooldown;
    isDistributor[gov] = true;

    emit DistributorSet(gov, true);
  }

  function accrueReward(address _referrer, uint256 _amount) external onlyDistributor nonReentrant {
    require(_referrer != address(0), "invalid referrer");
    require(_amount > 0, "invalid amount");

    accruedRewards[_referrer] += _amount;
    lastAccrualAt[_referrer] = block.timestamp;

    emit RewardAccrued(_referrer, _amount, accruedRewards[_referrer]);
  }

  function claim() external nonReentrant returns (uint256 amount) {
    amount = accruedRewards[msg.sender];
    require(amount > 0, "no rewards");

    uint256 cooldownEndsAt = lastAccrualAt[msg.sender] + claimCooldown;
    require(block.timestamp >= cooldownEndsAt, "cooldown active");
    require(IERC20Transfer(rewardToken).balanceOf(address(this)) >= amount, "insufficient reward balance");

    // State update before transfer to preserve reentrancy-safe claim semantics.
    accruedRewards[msg.sender] = 0;

    _safeTransfer(rewardToken, msg.sender, amount);

    emit RewardClaimed(msg.sender, amount);
  }

  function getClaimableInfo(
    address _referrer
  ) external view returns (uint256 claimable, uint256 cooldownEndsAt, uint256 cooldownRemaining) {
    claimable = accruedRewards[_referrer];
    cooldownEndsAt = lastAccrualAt[_referrer] + claimCooldown;

    if (block.timestamp >= cooldownEndsAt) {
      cooldownRemaining = 0;
    } else {
      cooldownRemaining = cooldownEndsAt - block.timestamp;
    }
  }

  function setDistributor(address _distributor, bool _active) external onlyGov {
    require(_distributor != address(0), "invalid distributor");
    isDistributor[_distributor] = _active;
    emit DistributorSet(_distributor, _active);
  }

  function setClaimCooldown(uint256 _claimCooldown) external onlyGov {
    emit ClaimCooldownUpdated(claimCooldown, _claimCooldown);
    claimCooldown = _claimCooldown;
  }

  function setGov(address _nextGov) external onlyGov {
    require(_nextGov != address(0), "invalid gov");
    emit GovUpdated(gov, _nextGov);
    gov = _nextGov;
  }

  function _safeTransfer(address token, address to, uint256 amount) internal {
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(IERC20Transfer.transfer.selector, to, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "transfer failed");
  }
}
