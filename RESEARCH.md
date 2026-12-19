# Zama Protocol on BNB Chain — research (verified 20 Dec 2026)

Track: BNB Privacy Hackathon, **Zama — Confidential Onchain Finance, $10,000**
(10,000 cUSDT, up to 5 winners: 3,500 / 2,500 / 2,000 / 1,000 / 1,000).
Hackathon 15 Dec 2026 – **15 Jan 2027 23:59**, hosted on HackQuest.
404Seal picks **confidential treasury envelopes + sealed supplier invoices**
(404Swap = NEAR payroll, 404Agent = Hinkal agent payments, 404Till = Privacy
Pools merchant checkout — all distinct; sealed-bid/agent-budget suites already
exist in this track, so 404Seal avoids those too).

## Verified facts (official sources)
- Zama Protocol went **live on BNB Smart Chain testnet 15 Dec 2026**; BSC
  mainnet planned **Q1 2027**. FHE lets contracts compute on encrypted data;
  balances, amounts, positions stay confidential.
  https://www.zama.org/post/zama-is-now-multichain-bringing-confidentiality-to-the-bnb-chain-ecosystem
- Season 6 = Zama track of the BNB Privacy Hackathon; submissions close
  **15 Jan 2027**; rewards in cUSDT; workshop 22 Dec 2026.
  https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain
- Submission requirements (same post): functioning app **deployed on BSC
  testnet**, contract + frontend code, working website demo, documentation,
  **3-minute video**, X thread/article. Judging: use case, confidentiality
  design, functionality, UX, mainnet readiness.
- Confidential tokens follow **ERC-7984**; any BEP-20 (incl. stablecoins) can
  be wrapped (USDT → cUSDT 1:1, shield/unshield). `transfer` →
  `confidentialTransfer`, `balanceOf` → `confidentialBalanceOf` (returns an
  euint64 handle). https://www.zama.org/erc-7984 ·
  https://www.zama.org/confidential-tokens/cusdt
- Confidential ≠ anonymous: **addresses, token contract and timing stay
  public** (KYT/AML/sanctions screening still works); holders can grant an
  auditor/regulator expiring, revocable read access with no right to move
  funds. (Multichain post above.)
- SDK: new default `@zama-fhe/sdk` (+ `@zama-fhe/react-sdk`); legacy
  `@zama-fhe/relayer-sdk`. Shield/transfer/unshield, client-side input
  encryption, authorized decryption. https://docs.zama.org/protocol/sdk
- Solidity: `@fhevm/solidity`, encrypted types (`euint64`, `ebool`,
  `externalEuint64`), `FHE.fromExternal`, `FHE.le/and/select/sub`,
  `FHE.allow/allowThis/allowTransient` (ACL is per-handle — re-grant after
  every reassignment). BSC config: `ZamaBscConfig` in
  `@fhevm/solidity/config/ZamaConfig.sol` (BNB Chain + testnet);
  `ZamaMultiChainConfig` covers all chains. Foundry testing via `@fhevm/forge`.
  https://docs.zama.org/protocol · https://docs.zama.org/protocol/solidity-guides/foundry/reference/chains-and-rpc
- BSC testnet stack (docs chains-and-rpc page): chainId **97**
  (`bnb_smart_chain_testnet`), relayer `https://relayer.testnet.zama.org`,
  ACL `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`,
  FHEVMExecutor `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08`,
  InputVerifier `0xDd378841F0125656b97818d9d371e1027Df4c424`,
  KMSVerifier `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`,
  ProtocolConfig `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED`.
  Test assets linked from the Season 6 post: confidential token registry,
  cUSDCMock, USDCMock on testnet.bscscan.com (exact wrapper address to be
  read from the registry at deploy time — not guessed here).

## Live verification (20 Dec 2026, read-only BSC testnet RPC)
`eth_chainId` = 97. `eth_getCode` on ACL, FHEVMExecutor, InputVerifier,
KMSVerifier, ProtocolConfig: **170 bytes each** (proxy code present) —
protocol stack is deployed on BSC testnet. No wallet, no broadcast.

## Honest gates (what is NOT done yet)
- This repo is a **dry-run model + contract design sketch**
  (`contracts/SealVault.sol`, not compiled). No contract deployed, no cUSDT
  moved, no fake tx hashes anywhere.
- To become a valid final submission it still needs: compile with
  `@fhevm/solidity`/Foundry, testnet BNB faucet funds, deployer wallet
  signature (**Paduka's tap**), deploy to BSC testnet, wrap test USDT→cUSDT
  via registry wrapper, host the demo, record/extend video to 3 minutes,
  post X thread, submit on HackQuest (**English locale /en/**).
- Wrap/unshield legs expose the public amount at the boundary (inherent to
  wrappers); inside 404Seal, budgets/caps/invoice amounts stay encrypted.
