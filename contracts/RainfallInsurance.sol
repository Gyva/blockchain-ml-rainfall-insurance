// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract RainfallInsurance {
    address public owner;
    address public oracle;
    bool public droughtDeclared;

    struct Policy {
        uint256 payout;
        bool claimed;
    }

    mapping(address => Policy) public policies;

    // Nonces used for signed oracle reports to prevent replay

    mapping(uint256 => bool) public usedNonces;

    event PolicyPurchased(address indexed farmer, uint256 payout);
    event DroughtReported(bool drought);
    event PayoutClaimed(address indexed farmer, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "owner only");
        _;
    }

    modifier onlyOracle() {
        require(msg.sender == oracle, "oracle only");
        _;
    }

    constructor(address _oracle) payable {
        owner = msg.sender;
        oracle = _oracle;
    }

    function buyPolicy() external payable {
        require(msg.value > 0, "premium required");
        require(policies[msg.sender].payout == 0, "policy exists");
        uint256 payout = msg.value * 2;
        policies[msg.sender] = Policy({payout: payout, claimed: false});
        emit PolicyPurchased(msg.sender, payout);
    }

    function reportDrought(bool _drought) external onlyOracle {
        droughtDeclared = _drought;
        emit DroughtReported(_drought);
    }

    // Allow oracle to report drought via an off-chain signature.

    function reportDroughtSigned(bool _drought, uint256 _nonce, bytes calldata signature) external {
        require(!usedNonces[_nonce], "nonce used");
        require(signature.length == 65, "invalid signature length");

        bytes32 message = keccak256(abi.encodePacked(address(this), _drought, _nonce));
        bytes32 ethSignedMessage = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", message));

        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(add(signature.offset, 0x20))
            s := calldataload(add(signature.offset, 0x40))
            v := byte(0, calldataload(add(signature.offset, 0x60)))
        }

        address signer = ecrecover(ethSignedMessage, v, r, s);
        require(signer == oracle, "invalid signer");

        usedNonces[_nonce] = true;
        droughtDeclared = _drought;
        emit DroughtReported(_drought);
    }

    // Owner helper for testing: allow owner to set drought flag directly
    
    function setDrought(bool _drought) external onlyOwner {
        droughtDeclared = _drought;
        emit DroughtReported(_drought);
    }

    function claimPayout() external {
        require(droughtDeclared, "no drought");
        Policy storage p = policies[msg.sender];
        require(p.payout > 0, "no policy");
        require(!p.claimed, "already claimed");
        require(address(this).balance >= p.payout, "insufficient funds in contract");
        uint256 amount = p.payout;
        p.payout = 0;
        p.claimed = true;
        payable(msg.sender).transfer(amount);
        emit PayoutClaimed(msg.sender, amount);
    }

    function fund() external payable onlyOwner {}

    function withdraw(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "insufficient balance");
        payable(owner).transfer(amount);
    }

    function setOracle(address _oracle) external onlyOwner {
        oracle = _oracle;
    }
}
