# 404Seal — Confidential Treasury Envelopes on Zama fhEVM

**BNB Privacy Hackathon · Zama track (Confidential Onchain Finance, $10,000 cUSDT) · BSC testnet (97)**

A company treasury on a public chain publishes its runway, department budgets
and every supplier invoice. 404Seal seals them: budgets, per-transaction caps,
remaining balances and invoice amounts are **encrypted cUSDT (`euint64`
handles)** under the Zama Protocol. Spends are approved homomorphically and
branchlessly —

```
approved = FHE.select(FHE.and(FHE.le(amount, remaining), FHE.le(amount, cap)), amount, 0)
```

— so an over-cap request settles a **sealed zero** instead of reverting and
leaking the balance through a side channel. Auditors get expiring, revocable,
ACL-gated decryption (read-only, never spend rights). Addresses and timing
stay public, so AML/KYT screening keeps working.

## What's here
- `index.html` — interactive dry-run demo (seal envelope → sealed spend /
  over-cap sealed-zero → public vs owner vs auditor views). Open in a browser.
- `lib.mjs` — tested dry-run model of the FHE semantics (branchless select,
  per-handle ACL, handle rotation, sealed invoices, deployment plan).
- `contracts/SealVault.sol` — Solidity design sketch (`ZamaBscConfig`,
  ERC-7984 cUSDT, `FHE.fromExternal/le/and/select/sub`, `allow/allowThis/
  allowTransient`). **Not compiled or deployed yet** — see gates.
- `test/lib.test.mjs` — 12 tests, `npm test` (node --test), all passing.
- `RESEARCH.md` — verified Zama/BSC-testnet facts with official sources.
- `SUBMISSION.md`, `VIDEO-AND-SUBMISSION.md` — HackQuest fields + X draft.
- `video/` — ~80s pitch video (English narration, burned subtitles) + .srt.
  Final submission needs a 3-minute cut after testnet deployment.

## Run
```sh
npm test          # 12/12
python3 -m http.server 8000   # then open index.html
```

## Honest status / gates
Dry-run only: **no wallet connected, no funds moved, no contract deployed, no
fake transaction hashes.** Final submission still needs (Paduka's taps):
compile with `@fhevm/solidity` + Foundry, testnet BNB faucet, deploy
`SealVault` to BSC testnet, wrap test USDT → cUSDT via the registry wrapper,
host demo, extend video to 3 minutes, post X thread, submit on HackQuest
(English locale). Built by Ghost404, Indonesia.
