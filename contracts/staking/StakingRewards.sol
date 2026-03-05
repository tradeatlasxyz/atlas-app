// SPDX-License-Identifier: MIT
pragma solidity 0.7.6;

import {SafeMathUpgradeable} from "@openzeppelin/contracts-upgradeable/math/SafeMathUpgradeable.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/Initializable.sol";
import {ContextUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ContextUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import {AccessControlUpgradeable} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";

import {IStakingRewards} from "./IStakingRewards.sol";

/**
 * @title StakingRewards
 * @notice Upgradeable staking contract for token holders to earn USDC rewards from vault performance fees
 * @dev Based on Synthetix StakingRewards pattern with 3-day lockup modification.
 *      Compatible with Solidity 0.7.6 and OpenZeppelin v3.
 *
 * Key Features:
 * - Stake tokens to earn USDC rewards
 * - 3-day lockup period on staked tokens (configurable)
 * - 7-day reward distribution period (configurable)
 * - Synthetix-style rewardPerToken accumulator for gas-efficient rewards
 * - Upgradeable via proxy
 * - AccessControl for role-based permissions
 * - Pausable for emergency situations
 *
 * Roles:
 * - REWARDS_DISTRIBUTOR_ROLE: Can call notifyRewardAmount to add rewards
 * - PAUSER_ROLE: Can pause/unpause the contract
 * - DEFAULT_ADMIN_ROLE: Can set durations, grant roles
 */
contract StakingRewards is
  Initializable,
  ContextUpgradeable,
  AccessControlUpgradeable,
  PausableUpgradeable,
  ReentrancyGuardUpgradeable
{
  using SafeMathUpgradeable for uint256;

  // ============================================================================
  // CONSTANTS & ROLES
  // ============================================================================

  bytes32 public constant REWARDS_DISTRIBUTOR_ROLE = keccak256("REWARDS_DISTRIBUTOR_ROLE");
  bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

  uint256 private constant PRECISION = 1e18;

  // ============================================================================
  // STATE VARIABLES
  // ============================================================================

  /// @notice The token users stake
  address public stakingToken;

  /// @notice The token used for rewards (USDC)
  address public rewardsToken;

  /// @notice Duration of reward distribution period (default 7 days)
  uint256 public rewardsDuration;

  /// @notice Lock duration before withdrawal allowed (default 3 days)
  uint256 public lockDuration;

  /// @notice Timestamp when current reward period ends
  uint256 public periodFinish;

  /// @notice Reward rate per second
  uint256 public rewardRate;

  /// @notice Last time rewards were updated
  uint256 public lastUpdateTime;

  /// @notice Accumulated reward per token (scaled by PRECISION)
  uint256 public rewardPerTokenStored;

  /// @dev Total staked tokens
  uint256 private _totalSupply;

  /// @notice User's reward per token paid (for calculating earned)
  mapping(address => uint256) public userRewardPerTokenPaid;

  /// @notice User's accrued rewards (not yet claimed)
  mapping(address => uint256) public rewards;

  /// @dev User's staked balance
  mapping(address => uint256) private _balances;

  /// @dev User's lock end timestamp
  mapping(address => uint256) private _lockEnd;

  // ============================================================================
  // EVENTS
  // ============================================================================

  event Staked(address indexed user, uint256 amount);
  event Withdrawn(address indexed user, uint256 amount);
  event RewardPaid(address indexed user, uint256 reward);
  event RewardAdded(uint256 reward);
  event RewardsDurationUpdated(uint256 newDuration);
  event LockDurationUpdated(uint256 newDuration);
  event Recovered(address token, uint256 amount);

  // ============================================================================
  // INITIALIZER
  // ============================================================================

  /**
   * @notice Initialize the staking contract
   * @param _stakingToken The staking token address
   * @param _rewardsToken The USDC token address
   * @param _rewardsDuration Initial rewards duration (default: 7 days = 604800)
   * @param _lockDuration Initial lock duration (default: 3 days = 259200)
   */
  function initialize(
    address _stakingToken,
    address _rewardsToken,
    uint256 _rewardsDuration,
    uint256 _lockDuration
  ) external initializer {
    require(_stakingToken != address(0), "Invalid staking token");
    require(_rewardsToken != address(0), "Invalid rewards token");
    require(_rewardsDuration > 0, "Invalid rewards duration");

    // Initialize in linearized order
    // NOTE: OpenZeppelin Upgrades validation expects ContextUpgradeable to be initialized explicitly.
    __Context_init();
    __AccessControl_init();
    __Pausable_init();
    __ReentrancyGuard_init();

    stakingToken = _stakingToken;
    rewardsToken = _rewardsToken;
    rewardsDuration = _rewardsDuration;
    lockDuration = _lockDuration;

    // Grant roles to deployer
    _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
    _setupRole(REWARDS_DISTRIBUTOR_ROLE, msg.sender);
    _setupRole(PAUSER_ROLE, msg.sender);
  }

  // ============================================================================
  // MODIFIERS
  // ============================================================================

  modifier updateReward(address account) {
    rewardPerTokenStored = rewardPerToken();
    lastUpdateTime = lastTimeRewardApplicable();
    if (account != address(0)) {
      rewards[account] = earned(account);
      userRewardPerTokenPaid[account] = rewardPerTokenStored;
    }
    _;
  }

  // ============================================================================
  // USER ACTIONS
  // ============================================================================

  /**
   * @notice Stake tokens to earn rewards
   * @param amount The amount of staking tokens to stake
   */
  function stake(uint256 amount) external nonReentrant whenNotPaused updateReward(msg.sender) {
    require(amount > 0, "Cannot stake 0");

    _totalSupply = _totalSupply.add(amount);
    _balances[msg.sender] = _balances[msg.sender].add(amount);

    // Set lock end time (resets on each stake)
    _lockEnd[msg.sender] = block.timestamp.add(lockDuration);

    _safeTransferFrom(stakingToken, msg.sender, address(this), amount);

    emit Staked(msg.sender, amount);
  }

  /**
   * @notice Withdraw staked tokens (respects lock period)
   * @param amount The amount of staked tokens to withdraw
   */
  function withdraw(uint256 amount) public nonReentrant updateReward(msg.sender) {
    require(amount > 0, "Cannot withdraw 0");
    require(_balances[msg.sender] >= amount, "Insufficient balance");
    require(block.timestamp >= _lockEnd[msg.sender], "Still locked");

    _totalSupply = _totalSupply.sub(amount);
    _balances[msg.sender] = _balances[msg.sender].sub(amount);

    _safeTransfer(stakingToken, msg.sender, amount);

    emit Withdrawn(msg.sender, amount);
  }

  /**
   * @notice Claim earned rewards
   */
  function getReward() public nonReentrant updateReward(msg.sender) {
    uint256 reward = rewards[msg.sender];
    if (reward > 0) {
      rewards[msg.sender] = 0;
      _safeTransfer(rewardsToken, msg.sender, reward);
      emit RewardPaid(msg.sender, reward);
    }
  }

  /**
   * @notice Withdraw all staked tokens and claim rewards
   */
  function exit() external {
    withdraw(_balances[msg.sender]);
    getReward();
  }

  // ============================================================================
  // VIEW FUNCTIONS
  // ============================================================================

  /**
   * @notice Get the total staked supply
   * @return The total staked tokens
   */
  function totalSupply() external view returns (uint256) {
    return _totalSupply;
  }

  /**
   * @notice Get the staked balance of an account
   * @param account The address to check
   * @return The staked balance
   */
  function balanceOf(address account) external view returns (uint256) {
    return _balances[account];
  }

  /**
   * @notice Get the lock end timestamp for an account
   * @param account The address to check
   * @return The timestamp when the lock expires
   */
  function lockEnd(address account) external view returns (uint256) {
    return _lockEnd[account];
  }

  /**
   * @notice Check if an account can withdraw
   * @param account The address to check
   * @return True if the lock period has passed
   */
  function canWithdraw(address account) external view returns (bool) {
    return block.timestamp >= _lockEnd[account];
  }

  /**
   * @notice Get the last time rewards are applicable
   * @return The minimum of block.timestamp and periodFinish
   */
  function lastTimeRewardApplicable() public view returns (uint256) {
    return block.timestamp < periodFinish ? block.timestamp : periodFinish;
  }

  /**
   * @notice Get the reward per token value
   * @return The accumulated reward per token
   */
  function rewardPerToken() public view returns (uint256) {
    if (_totalSupply == 0) {
      return rewardPerTokenStored;
    }
    return
      rewardPerTokenStored.add(
        lastTimeRewardApplicable().sub(lastUpdateTime).mul(rewardRate).mul(PRECISION).div(_totalSupply)
      );
  }

  /**
   * @notice Get the earned rewards for an account
   * @param account The address to check
   * @return The earned rewards (not yet claimed)
   */
  function earned(address account) public view returns (uint256) {
    return
      _balances[account].mul(rewardPerToken().sub(userRewardPerTokenPaid[account])).div(PRECISION).add(
        rewards[account]
      );
  }

  /**
   * @notice Get the reward for a given duration
   * @return The total rewards for the duration
   */
  function getRewardForDuration() external view returns (uint256) {
    return rewardRate.mul(rewardsDuration);
  }

  // ============================================================================
  // ADMIN FUNCTIONS
  // ============================================================================

  /**
   * @notice Notify the contract of new rewards
   * @dev Only callable by REWARDS_DISTRIBUTOR_ROLE
   * @param reward The amount of rewards to add
   */
  function notifyRewardAmount(uint256 reward) external updateReward(address(0)) {
    require(hasRole(REWARDS_DISTRIBUTOR_ROLE, msg.sender), "Not rewards distributor");

    if (block.timestamp >= periodFinish) {
      rewardRate = reward.div(rewardsDuration);
    } else {
      uint256 remaining = periodFinish.sub(block.timestamp);
      uint256 leftover = remaining.mul(rewardRate);
      rewardRate = reward.add(leftover).div(rewardsDuration);
    }

    // Ensure the provided reward amount is not more than the balance
    uint256 balance = _balanceOf(rewardsToken, address(this));
    require(rewardRate <= balance.div(rewardsDuration), "Reward too high");

    lastUpdateTime = block.timestamp;
    periodFinish = block.timestamp.add(rewardsDuration);

    emit RewardAdded(reward);
  }

  /**
   * @notice Set the rewards duration
   * @dev Only callable by admin, only when period finished
   * @param _rewardsDuration The new duration in seconds
   */
  function setRewardsDuration(uint256 _rewardsDuration) external {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "Not admin");
    require(block.timestamp > periodFinish, "Reward period not finished");
    rewardsDuration = _rewardsDuration;
    emit RewardsDurationUpdated(_rewardsDuration);
  }

  /**
   * @notice Set the lock duration
   * @dev Only callable by admin
   * @param _lockDuration The new lock duration in seconds
   */
  function setLockDuration(uint256 _lockDuration) external {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "Not admin");
    lockDuration = _lockDuration;
    emit LockDurationUpdated(_lockDuration);
  }

  /**
   * @notice Pause the contract
   */
  function pause() external {
    require(hasRole(PAUSER_ROLE, msg.sender), "Not pauser");
    _pause();
  }

  /**
   * @notice Unpause the contract
   */
  function unpause() external {
    require(hasRole(PAUSER_ROLE, msg.sender), "Not pauser");
    _unpause();
  }

  /**
   * @notice Recover accidentally sent ERC20 tokens
   * @dev Cannot recover staking or rewards tokens
   * @param tokenAddress The token to recover
   * @param tokenAmount The amount to recover
   */
  function recoverERC20(address tokenAddress, uint256 tokenAmount) external {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "Not admin");
    require(tokenAddress != stakingToken, "Cannot withdraw staking token");
    require(tokenAddress != rewardsToken, "Cannot withdraw rewards token");
    _safeTransfer(tokenAddress, msg.sender, tokenAmount);
    emit Recovered(tokenAddress, tokenAmount);
  }

  // ============================================================================
  // INTERNAL HELPERS
  // ============================================================================

  function _safeTransfer(address token, address to, uint256 amount) internal {
    // solhint-disable-next-line avoid-low-level-calls
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "Transfer failed");
  }

  function _safeTransferFrom(address token, address from, address to, uint256 amount) internal {
    // solhint-disable-next-line avoid-low-level-calls
    (bool success, bytes memory data) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
    require(success && (data.length == 0 || abi.decode(data, (bool))), "TransferFrom failed");
  }

  function _balanceOf(address token, address account) internal view returns (uint256) {
    (bool success, bytes memory data) = token.staticcall(abi.encodeWithSelector(0x70a08231, account));
    require(success, "BalanceOf failed");
    return abi.decode(data, (uint256));
  }

  // ============================================================================
  // STORAGE GAP (for future upgrades)
  // ============================================================================

  uint256[50] private __gap;
}
