// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

contract ReferralRegistry {
  /// @notice referral code => affiliate owner
  mapping(bytes32 => address) public codeOwners;
  /// @notice (vault, trader) => code (first-touch, immutable once set)
  mapping(address => mapping(address => bytes32)) public vaultTraderCodes;
  /// @notice affiliate => list of codes owned
  mapping(address => bytes32[]) public affiliateCodes;
  /// @notice handlers allowed to bind code (DepositRouter)
  mapping(address => bool) public isHandler;
  /// @notice frozen codes cannot be used for new trader bindings.
  mapping(bytes32 => bool) public frozenCodes;

  address public gov;

  // 1-based index of code within affiliateCodes[owner] to support O(1) removals.
  mapping(bytes32 => uint256) private affiliateCodeIndex;

  event GovUpdated(address indexed previousGov, address indexed nextGov);
  event HandlerSet(address indexed handler, bool active);
  event CodeRegistered(bytes32 indexed code, address indexed owner);
  event CodeOwnerUpdated(bytes32 indexed code, address indexed previousOwner, address indexed newOwner);
  event CodeFrozen(bytes32 indexed code);
  event CodeUnfrozen(bytes32 indexed code);
  event TraderReferralCodeSet(address indexed vault, address indexed trader, bytes32 indexed code, address referrer);

  modifier onlyGov() {
    require(msg.sender == gov, "only gov");
    _;
  }

  modifier onlyHandler() {
    require(isHandler[msg.sender], "only handler");
    _;
  }

  constructor(address _gov) {
    gov = _gov == address(0) ? msg.sender : _gov;
  }

  /// @notice Anyone can register a human-readable bytes32 code.
  function registerCode(bytes32 _code) external {
    require(_code != bytes32(0), "invalid code");
    require(codeOwners[_code] == address(0), "code already registered");

    codeOwners[_code] = msg.sender;
    _addCodeToOwner(msg.sender, _code);

    emit CodeRegistered(_code, msg.sender);
  }

  /// @notice First-touch referral bind for a vault + trader pair.
  function setTraderReferralCode(address _vault, address _trader, bytes32 _code) external onlyHandler {
    require(_code != bytes32(0), "invalid code");

    // First-touch binding: keep original code forever for this vault/trader pair.
    if (vaultTraderCodes[_vault][_trader] != bytes32(0)) {
      return;
    }

    address referrer = codeOwners[_code];
    require(referrer != address(0), "code not registered");
    require(referrer != _trader, "self-referral blocked");
    require(!frozenCodes[_code], "code frozen");

    vaultTraderCodes[_vault][_trader] = _code;

    emit TraderReferralCodeSet(_vault, _trader, _code, referrer);
  }

  function getTraderReferralInfo(address _vault, address _trader) external view returns (bytes32 code, address referrer) {
    code = vaultTraderCodes[_vault][_trader];
    referrer = codeOwners[code];
  }

  function setCodeOwner(bytes32 _code, address _newOwner) external {
    require(codeOwners[_code] == msg.sender, "not code owner");
    _setCodeOwner(_code, _newOwner);
  }

  function govSetCodeOwner(bytes32 _code, address _newOwner) external onlyGov {
    _setCodeOwner(_code, _newOwner);
  }

  function setHandler(address _handler, bool _active) external onlyGov {
    isHandler[_handler] = _active;
    emit HandlerSet(_handler, _active);
  }

  function freezeCode(bytes32 _code) external onlyGov {
    require(codeOwners[_code] != address(0), "code not registered");
    frozenCodes[_code] = true;
    emit CodeFrozen(_code);
  }

  function unfreezeCode(bytes32 _code) external onlyGov {
    require(codeOwners[_code] != address(0), "code not registered");
    frozenCodes[_code] = false;
    emit CodeUnfrozen(_code);
  }

  function setGov(address _nextGov) external onlyGov {
    require(_nextGov != address(0), "invalid gov");
    emit GovUpdated(gov, _nextGov);
    gov = _nextGov;
  }

  function getAffiliateCodes(address _affiliate) external view returns (bytes32[] memory) {
    return affiliateCodes[_affiliate];
  }

  function _setCodeOwner(bytes32 _code, address _newOwner) internal {
    require(_newOwner != address(0), "invalid owner");

    address prevOwner = codeOwners[_code];
    require(prevOwner != address(0), "code not registered");

    if (prevOwner == _newOwner) {
      return;
    }

    _removeCodeFromOwner(prevOwner, _code);
    codeOwners[_code] = _newOwner;
    _addCodeToOwner(_newOwner, _code);

    emit CodeOwnerUpdated(_code, prevOwner, _newOwner);
  }

  function _addCodeToOwner(address _owner, bytes32 _code) internal {
    affiliateCodes[_owner].push(_code);
    affiliateCodeIndex[_code] = affiliateCodes[_owner].length;
  }

  function _removeCodeFromOwner(address _owner, bytes32 _code) internal {
    uint256 idx = affiliateCodeIndex[_code];
    if (idx == 0) {
      return;
    }

    uint256 last = affiliateCodes[_owner].length;
    uint256 swapIndex = idx - 1;

    if (swapIndex != last - 1) {
      bytes32 movedCode = affiliateCodes[_owner][last - 1];
      affiliateCodes[_owner][swapIndex] = movedCode;
      affiliateCodeIndex[movedCode] = idx;
    }

    affiliateCodes[_owner].pop();
    affiliateCodeIndex[_code] = 0;
  }
}
