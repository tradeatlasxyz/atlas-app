// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

interface IERC20MintLike {
  function transfer(address to, uint256 amount) external returns (bool);
}

contract MockVaultPoolLogic {
  string public name = "Mock Vault Share";
  string public symbol = "mVSHARE";
  uint8 public decimals = 18;
  uint256 public totalSupply;
  address public immutable usdc;

  mapping(address => uint256) public balanceOf;
  mapping(address => mapping(address => uint256)) public allowance;

  event Transfer(address indexed from, address indexed to, uint256 value);
  event Approval(address indexed owner, address indexed spender, uint256 value);

  constructor(address _usdc) {
    usdc = _usdc;
  }

  function mint(address to, uint256 amount) external {
    totalSupply += amount;
    balanceOf[to] += amount;
    emit Transfer(address(0), to, amount);
  }

  function approve(address spender, uint256 amount) external returns (bool) {
    allowance[msg.sender][spender] = amount;
    emit Approval(msg.sender, spender, amount);
    return true;
  }

  function transferFrom(address from, address to, uint256 amount) external returns (bool) {
    require(allowance[from][msg.sender] >= amount, "insufficient allowance");
    require(balanceOf[from] >= amount, "insufficient balance");
    allowance[from][msg.sender] -= amount;
    balanceOf[from] -= amount;
    balanceOf[to] += amount;
    emit Transfer(from, to, amount);
    return true;
  }

  /// @notice Burns shares from msg.sender and sends USDC to msg.sender at 1 USDC per 1e18 shares.
  function withdraw(uint256 fundTokenAmount) external {
    require(balanceOf[msg.sender] >= fundTokenAmount, "insufficient shares");
    balanceOf[msg.sender] -= fundTokenAmount;
    totalSupply -= fundTokenAmount;
    emit Transfer(msg.sender, address(0), fundTokenAmount);

    uint256 usdcOut = fundTokenAmount / 1e12;
    require(IERC20MintLike(usdc).transfer(msg.sender, usdcOut), "usdc transfer failed");
  }
}
