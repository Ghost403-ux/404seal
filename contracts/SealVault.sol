// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// DESIGN SKETCH — not compiled/deployed in this dry-run submission.
// Compile with @fhevm/solidity (Foundry template, docs.zama.org) and deploy
// to BNB Smart Chain testnet (chain 97) after funding a deployer wallet.
import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface IERC7984 {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
    function confidentialBalanceOf(address account) external view returns (euint64);
}

/// @title SealVault — confidential treasury envelopes + sealed invoices in cUSDT.
/// Budgets, caps, remaining balances and invoice amounts are euint64 handles.
/// Spend approval is branchless: select(amount<=remaining && amount<=cap, amount, 0),
/// so a failed spend settles zero instead of reverting (no balance probing).
contract SealVault is ZamaBscConfig {
    struct Envelope { euint64 remaining; euint64 perTxCap; uint64 spends; bool exists; }
    struct Invoice { address counterparty; euint64 amount; uint64 due; bool paid; bool exists; }

    address public immutable owner;
    IERC7984 public immutable cUsdt; // ERC-7984 confidential USDT wrapper (BSC testnet registry)
    mapping(bytes32 => Envelope) public envelopes;
    mapping(bytes32 => Invoice) public invoices;

    event EnvelopeSealed(bytes32 indexed id);
    event SpendSealed(bytes32 indexed id, address indexed payee, euint64 approved);
    event InvoiceSealed(bytes32 indexed id, address indexed counterparty, uint64 due);
    event AuditorGranted(bytes32 indexed id, address indexed auditor);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor(address _cUsdt) { owner = msg.sender; cUsdt = IERC7984(_cUsdt); }

    function sealEnvelope(bytes32 id, externalEuint64 encBudget, externalEuint64 encCap, bytes calldata proof)
        external onlyOwner
    {
        require(!envelopes[id].exists, "exists");
        euint64 budget = FHE.fromExternal(encBudget, proof);
        euint64 cap = FHE.fromExternal(encCap, proof);
        envelopes[id] = Envelope({remaining: budget, perTxCap: cap, spends: 0, exists: true});
        FHE.allowThis(budget); FHE.allow(budget, owner);
        FHE.allowThis(cap);    FHE.allow(cap, owner);
        emit EnvelopeSealed(id);
    }

    function requestSpend(bytes32 id, address payee, externalEuint64 encAmount, bytes calldata proof)
        external onlyOwner returns (euint64 approved)
    {
        Envelope storage env = envelopes[id];
        require(env.exists, "unknown envelope");
        euint64 amount = FHE.fromExternal(encAmount, proof);
        ebool ok = FHE.and(FHE.le(amount, env.remaining), FHE.le(amount, env.perTxCap));
        approved = FHE.select(ok, amount, FHE.asEuint64(0));
        env.remaining = FHE.sub(env.remaining, approved);
        env.spends += 1;
        // ACL is per-handle: re-grant after every reassignment.
        FHE.allowThis(env.remaining); FHE.allow(env.remaining, owner);
        FHE.allowTransient(approved, address(cUsdt));
        FHE.allow(approved, payee);
        cUsdt.confidentialTransferFrom(owner, payee, approved); // owner setOperator(SealVault) first
        emit SpendSealed(id, payee, approved);
    }

    function sealInvoice(bytes32 id, address counterparty, externalEuint64 encAmount, bytes calldata proof, uint64 due)
        external onlyOwner
    {
        require(!invoices[id].exists, "exists");
        euint64 amount = FHE.fromExternal(encAmount, proof);
        invoices[id] = Invoice({counterparty: counterparty, amount: amount, due: due, paid: false, exists: true});
        FHE.allowThis(amount); FHE.allow(amount, owner); FHE.allow(amount, counterparty);
        emit InvoiceSealed(id, counterparty, due);
    }

    /// Selective disclosure: auditor can decrypt the remaining handle, never spend.
    function grantAuditorView(bytes32 id, address auditor) external onlyOwner {
        FHE.allow(envelopes[id].remaining, auditor);
        emit AuditorGranted(id, auditor);
    }
}
