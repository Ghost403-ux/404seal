# 404Seal — video + X + HackQuest checklist

## Video
- `video/404seal-pitch.mp4` (~80s, English narration, burned subtitles) +
  `video/404seal-pitch.srt`. Track requires a **3-minute** demo video for the
  final submission — extend with live BSC-testnet deploy + wrap/spend/decrypt
  screen capture after deployment. Do not submit the 80s cut as the final.

## X thread draft (post only after deploy + Paduka approval; tag @zama @BNBCHAIN, #ZamaDeveloperProgram)
1/ Your DAO treasury is a public spreadsheet. Runway, budgets, supplier prices — every competitor can read them. Meet 404Seal: confidential treasury envelopes on @zama fhEVM, BNB Smart Chain testnet. 🧵
2/ Budgets, per-tx caps, remaining runway and invoice amounts are encrypted cUSDT (ERC-7984, euint64 handles). The chain sees addresses + timing for AML/KYT — never the numbers.
3/ Spends are approved on ciphertexts: select(amount ≤ remaining ∧ amount ≤ cap, amount, 0). Over-cap? It settles a sealed zero. No revert, no balance probing, no leak.
4/ Auditors get expiring, revocable ACL decryption — read-only, no spend rights. Compliance without publishing your treasury.
5/ Built for the BNB Privacy Hackathon Zama track by Ghost404 🇮🇩 Demo + code: [LINK AFTER PUSH/DEPLOY]

## HackQuest fields (English locale /en/ — never zh-cn)
- Project name: 404Seal — Confidential Treasury Envelopes
- Track: Zama (Confidential Onchain Finance)
- Description: from SUBMISSION.md
- GitHub repo: [after push — Paduka approval]
- Demo URL: [after hosting]
- Video URL: [3-min cut after deployment]
- Contract address (BSC testnet): [after deploy — real receipt only]
- Logo: logo-404seal.png (1024) / logo-404seal-512.png

## Pre-submit gates
- [ ] Compile SealVault.sol with @fhevm/solidity; @fhevm/forge tests pass
- [ ] Testnet BNB faucet + deployer signature (Paduka)
- [ ] Deploy to BSC testnet 97; wrap test USDT→cUSDT; live sealed spend + auditor decrypt
- [ ] Host demo; record 3-min video; post X thread; submit /en/ before 15 Jan 2027 23:59
