# 404Seal — HackQuest submission draft (Zama track)

**Name:** 404Seal — Confidential Treasury Envelopes
**Track:** Zama · Confidential Onchain Finance ($10,000 cUSDT) · BNB Privacy Hackathon
**Deadline:** 15 Jan 2027 23:59 · Submit via HackQuest **English locale (/en/)**

**One-liner:** Seal company/DAO treasury budgets, spend caps and supplier
invoices as encrypted cUSDT on Zama fhEVM (BSC testnet) — spends approved
homomorphically, auditors decrypt by ACL grant, competitors see only handles.

**Problem:** Public treasuries leak runway, department budgets and supplier
pricing to every competitor with a block explorer. That is why real treasury
operations stay offchain.

**Solution:** 404Seal envelopes hold encrypted budget + per-tx cap + remaining
(`euint64`). A spend request is evaluated entirely on ciphertexts:
`select(amount ≤ remaining ∧ amount ≤ cap, amount, 0)` — over-cap requests
settle a sealed zero, never a revert that probes the balance. Supplier
invoices are sealed the same way (counterparty + due date public, amount
encrypted). Selective disclosure: time-boxed, revocable auditor ACL grants,
decrypt-only. Addresses/timing remain public for AML/KYT.

**Why confidentiality is essential:** remove encryption and the product is a
public budget board — the exact leak it exists to prevent. The approval logic
itself (cap + remaining checks) only works because FHE computes on ciphertexts.

**Tech:** Zama Protocol fhEVM on BSC testnet (97), `@fhevm/solidity`
(`ZamaBscConfig`), ERC-7984 cUSDT, `@zama-fhe/sdk` client-side encryption +
relayer decryption, ACL `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`.

**Status (honest):** working interactive dry-run demo + 12/12 tested model +
`SealVault.sol` contract sketch. **Not yet deployed** — deployment to BSC
testnet (faucet BNB + deployer signature), hosted demo, 3-minute video and X
thread are the remaining steps before final submit. No fake tx hashes.

**Roadmap:** multi-sig envelope approvals, recurring sealed invoices,
runway alerts computed on encrypted remaining, mainnet (Q1 2027) launch partner
readiness.
