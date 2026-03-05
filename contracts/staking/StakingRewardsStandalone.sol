// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/**
 * @title StakingRewardsStandalone
 * @notice Staking contract for ATLAS token holders to earn USDC rewards
 * @dev Standalone version without OZ imports for simpler deployment
 *      Based on Synthetix StakingRewards pattern with 3-day lockup.
 */
contract StakingRewardsStandalone {
    // ============================================================================
    // CONSTANTS
    // ============================================================================

    uint256 private constant PRECISION = 1e18;

    // ============================================================================
    // STATE VARIABLES
    // ============================================================================

    address public owner;
    address public stakingToken;
    address public rewardsToken;

    uint256 public rewardsDuration;
    uint256 public lockDuration;
    uint256 public periodFinish;
    uint256 public rewardRate;
    uint256 public lastUpdateTime;
    uint256 public rewardPerTokenStored;
    uint256 private _totalSupply;

    mapping(address => uint256) public userRewardPerTokenPaid;
    mapping(address => uint256) public rewards;
    mapping(address => uint256) private _balances;
    mapping(address => uint256) private _lockEnd;
    mapping(address => bool) public rewardsDistributors;

    bool public paused;
    bool private _entered;

    // ============================================================================
    // EVENTS
    // ============================================================================

    event Staked(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardPaid(address indexed user, uint256 reward);
    event RewardAdded(uint256 reward);
    event RewardsDurationUpdated(uint256 newDuration);
    event LockDurationUpdated(uint256 newDuration);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event RewardsDistributorSet(address indexed account, bool status);
    event Paused(address account);
    event Unpaused(address account);

    // ============================================================================
    // MODIFIERS
    // ============================================================================

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyRewardsDistributor() {
        require(rewardsDistributors[msg.sender] || msg.sender == owner, "Not rewards distributor");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Paused");
        _;
    }

    modifier nonReentrant() {
        require(!_entered, "Reentrant call");
        _entered = true;
        _;
        _entered = false;
    }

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
    // CONSTRUCTOR
    // ============================================================================

    constructor(
        address _stakingToken,
        address _rewardsToken,
        uint256 _rewardsDuration,
        uint256 _lockDuration
    ) {
        require(_stakingToken != address(0), "Invalid staking token");
        require(_rewardsToken != address(0), "Invalid rewards token");
        require(_rewardsDuration > 0, "Invalid rewards duration");

        owner = msg.sender;
        stakingToken = _stakingToken;
        rewardsToken = _rewardsToken;
        rewardsDuration = _rewardsDuration;
        lockDuration = _lockDuration;
        rewardsDistributors[msg.sender] = true;

        emit OwnershipTransferred(address(0), msg.sender);
        emit RewardsDistributorSet(msg.sender, true);
    }

    // ============================================================================
    // USER ACTIONS
    // ============================================================================

    function stake(uint256 amount) external nonReentrant whenNotPaused updateReward(msg.sender) {
        require(amount > 0, "Cannot stake 0");

        _totalSupply += amount;
        _balances[msg.sender] += amount;
        _lockEnd[msg.sender] = block.timestamp + lockDuration;

        _safeTransferFrom(stakingToken, msg.sender, address(this), amount);

        emit Staked(msg.sender, amount);
    }

    function withdraw(uint256 amount) public nonReentrant updateReward(msg.sender) {
        require(amount > 0, "Cannot withdraw 0");
        require(_balances[msg.sender] >= amount, "Insufficient balance");
        require(block.timestamp >= _lockEnd[msg.sender], "Still locked");

        _totalSupply -= amount;
        _balances[msg.sender] -= amount;

        _safeTransfer(stakingToken, msg.sender, amount);

        emit Withdrawn(msg.sender, amount);
    }

    function getReward() public nonReentrant updateReward(msg.sender) {
        uint256 reward = rewards[msg.sender];
        if (reward > 0) {
            rewards[msg.sender] = 0;
            _safeTransfer(rewardsToken, msg.sender, reward);
            emit RewardPaid(msg.sender, reward);
        }
    }

    function exit() external {
        withdraw(_balances[msg.sender]);
        getReward();
    }

    // ============================================================================
    // VIEW FUNCTIONS
    // ============================================================================

    function totalSupply() external view returns (uint256) {
        return _totalSupply;
    }

    function balanceOf(address account) external view returns (uint256) {
        return _balances[account];
    }

    function lockEnd(address account) external view returns (uint256) {
        return _lockEnd[account];
    }

    function canWithdraw(address account) external view returns (bool) {
        return block.timestamp >= _lockEnd[account];
    }

    function lastTimeRewardApplicable() public view returns (uint256) {
        return block.timestamp < periodFinish ? block.timestamp : periodFinish;
    }

    function rewardPerToken() public view returns (uint256) {
        if (_totalSupply == 0) {
            return rewardPerTokenStored;
        }
        return rewardPerTokenStored + (
            (lastTimeRewardApplicable() - lastUpdateTime) * rewardRate * PRECISION / _totalSupply
        );
    }

    function earned(address account) public view returns (uint256) {
        return (
            _balances[account] * (rewardPerToken() - userRewardPerTokenPaid[account]) / PRECISION
        ) + rewards[account];
    }

    function getRewardForDuration() external view returns (uint256) {
        return rewardRate * rewardsDuration;
    }

    // ============================================================================
    // ADMIN FUNCTIONS
    // ============================================================================

    function notifyRewardAmount(uint256 reward) external onlyRewardsDistributor updateReward(address(0)) {
        if (block.timestamp >= periodFinish) {
            rewardRate = reward / rewardsDuration;
        } else {
            uint256 remaining = periodFinish - block.timestamp;
            uint256 leftover = remaining * rewardRate;
            rewardRate = (reward + leftover) / rewardsDuration;
        }

        // Ensure the provided reward amount is not more than the balance
        uint256 balance = _balanceOf(rewardsToken, address(this));
        require(rewardRate <= balance / rewardsDuration, "Reward too high");

        lastUpdateTime = block.timestamp;
        periodFinish = block.timestamp + rewardsDuration;

        emit RewardAdded(reward);
    }

    function setRewardsDuration(uint256 _rewardsDuration) external onlyOwner {
        require(block.timestamp > periodFinish, "Reward period not finished");
        rewardsDuration = _rewardsDuration;
        emit RewardsDurationUpdated(_rewardsDuration);
    }

    function setLockDuration(uint256 _lockDuration) external onlyOwner {
        lockDuration = _lockDuration;
        emit LockDurationUpdated(_lockDuration);
    }

    function setRewardsDistributor(address account, bool status) external onlyOwner {
        rewardsDistributors[account] = status;
        emit RewardsDistributorSet(account, status);
    }

    function pause() external onlyOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function recoverERC20(address tokenAddress, uint256 tokenAmount) external onlyOwner {
        require(tokenAddress != stakingToken, "Cannot withdraw staking token");
        require(tokenAddress != rewardsToken, "Cannot withdraw rewards token");
        _safeTransfer(tokenAddress, msg.sender, tokenAmount);
    }

    // ============================================================================
    // INTERNAL HELPERS
    // ============================================================================

    function _safeTransfer(address token, address to, uint256 amount) internal {
        (bool success, bytes memory data) = token.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
        require(success && (data.length == 0 || abi.decode(data, (bool))), "Transfer failed");
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) internal {
        (bool success, bytes memory data) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        require(success && (data.length == 0 || abi.decode(data, (bool))), "TransferFrom failed");
    }

    function _balanceOf(address token, address account) internal view returns (uint256) {
        (bool success, bytes memory data) = token.staticcall(abi.encodeWithSelector(0x70a08231, account));
        require(success, "BalanceOf failed");
        return abi.decode(data, (uint256));
    }
}
