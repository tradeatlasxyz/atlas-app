// SPDX-License-Identifier: MIT
pragma solidity 0.7.6;

/**
 * @title IStakingRewards
 * @notice Interface for the StakingRewards contract
 * @dev Based on Synthetix StakingRewards pattern with 3-day lockup modification
 */
interface IStakingRewards {
  // ============================================================================
  // EVENTS
  // ============================================================================

  event Staked(address indexed user, uint256 amount);
  event Withdrawn(address indexed user, uint256 amount);
  event RewardPaid(address indexed user, uint256 reward);
  event RewardAdded(uint256 reward);
  event RewardsDurationUpdated(uint256 newDuration);
  event LockDurationUpdated(uint256 newDuration);

  // ============================================================================
  // USER ACTIONS
  // ============================================================================

  /**
   * @notice Stake tokens to earn rewards
   * @param amount The amount of staking tokens to stake
   */
  function stake(uint256 amount) external;

  /**
   * @notice Withdraw staked tokens (respects lock period)
   * @param amount The amount of staked tokens to withdraw
   */
  function withdraw(uint256 amount) external;

  /**
   * @notice Claim earned rewards
   */
  function getReward() external;

  /**
   * @notice Withdraw all staked tokens and claim rewards
   */
  function exit() external;

  // ============================================================================
  // VIEW FUNCTIONS
  // ============================================================================

  /**
   * @notice Get the staked balance of an account
   * @param account The address to check
   * @return The staked balance
   */
  function balanceOf(address account) external view returns (uint256);

  /**
   * @notice Get the total staked supply
   * @return The total staked tokens
   */
  function totalSupply() external view returns (uint256);

  /**
   * @notice Get the earned rewards for an account
   * @param account The address to check
   * @return The earned rewards (not yet claimed)
   */
  function earned(address account) external view returns (uint256);

  /**
   * @notice Get the lock end timestamp for an account
   * @param account The address to check
   * @return The timestamp when the lock expires
   */
  function lockEnd(address account) external view returns (uint256);

  /**
   * @notice Check if an account can withdraw
   * @param account The address to check
   * @return True if the lock period has passed
   */
  function canWithdraw(address account) external view returns (bool);

  /**
   * @notice Get the reward per token value
   * @return The accumulated reward per token
   */
  function rewardPerToken() external view returns (uint256);

  /**
   * @notice Get the last time rewards are applicable
   * @return The minimum of block.timestamp and periodFinish
   */
  function lastTimeRewardApplicable() external view returns (uint256);

  /**
   * @notice Get the reward rate per second
   * @return The reward rate
   */
  function rewardRate() external view returns (uint256);

  /**
   * @notice Get the rewards duration
   * @return The duration in seconds
   */
  function rewardsDuration() external view returns (uint256);

  /**
   * @notice Get the lock duration
   * @return The lock duration in seconds
   */
  function lockDuration() external view returns (uint256);

  /**
   * @notice Get when the current reward period finishes
   * @return The finish timestamp
   */
  function periodFinish() external view returns (uint256);

  /**
   * @notice Get the staking token address
   * @return The staking token
   */
  function stakingToken() external view returns (address);

  /**
   * @notice Get the rewards token address
   * @return The rewards token
   */
  function rewardsToken() external view returns (address);

  // ============================================================================
  // ADMIN FUNCTIONS
  // ============================================================================

  /**
   * @notice Notify the contract of new rewards
   * @dev Only callable by rewardsDistribution address
   * @param reward The amount of rewards to add
   */
  function notifyRewardAmount(uint256 reward) external;

  /**
   * @notice Set the rewards duration
   * @dev Only callable by owner, only when period finished
   * @param _rewardsDuration The new duration in seconds
   */
  function setRewardsDuration(uint256 _rewardsDuration) external;

  /**
   * @notice Set the lock duration
   * @dev Only callable by owner
   * @param _lockDuration The new lock duration in seconds
   */
  function setLockDuration(uint256 _lockDuration) external;
}
