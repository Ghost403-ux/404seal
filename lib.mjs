// 404Seal — confidential treasury envelopes on Zama fhEVM (BSC testnet).
// DRY-RUN MODEL: simulates FHE semantics locally (branchless select, ACL-gated
// decryption, opaque handles). This is NOT real FHE and moves no funds.
// On-chain, amounts are euint64 ciphertext handles; the coprocessor computes
// FHE.le / FHE.and / FHE.select / FHE.sub without decrypting.

export const CHAIN = { id: 97, name: "BNB Smart Chain Testnet", alias: "bnb_smart_chain_testnet" };
export const PROTOCOL = {
  acl: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36",
  fhevmExecutor: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
  inputVerifier: "0xDd378841F0125656b97818d9d371e1027Df4c424",
  kmsVerifier: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
  protocolConfig: "0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED",
  relayerUrl: "https://relayer.testnet.zama.org",
};
export const MICRO = 1_000_000n; // model unit: 1 cUSDT = 1e6 micro-units

const isAddr = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);
function req(cond, msg) { if (!cond) throw new Error(msg); }
export function toMicro(cusdt) {
  req(typeof cusdt === "number" && Number.isFinite(cusdt) && cusdt >= 0, "amount must be >= 0");
  return BigInt(Math.round(cusdt * 1e6));
}
export const fromMicro = (m) => Number(m) / 1e6;

// Deterministic opaque handle (model stand-in for a bytes32 ciphertext handle).
export function handleFor(seed) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + s.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
  }
  return "0x" + (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).repeat(4);
}

export function createVault({ owner, name }) {
  req(isAddr(owner), "owner must be an address");
  req(typeof name === "string" && name.trim().length >= 2, "name required");
  return { owner, name: name.trim(), envelopes: new Map(), invoices: new Map(), acl: new Map(), seq: 0, dryRun: true };
}

// Seal a department budget envelope: cap + per-tx cap + remaining stay encrypted.
export function sealEnvelope(vault, { id, label, budgetCusdt, perTxCapCusdt }) {
  req(id && label, "id and label required");
  req(!vault.envelopes.has(id), "envelope exists");
  const budget = toMicro(budgetCusdt), cap = toMicro(perTxCapCusdt);
  req(budget > 0n && cap > 0n && cap <= budget, "0 < perTxCap <= budget required");
  const env = { id, label, _budget: budget, _remaining: budget, _cap: cap, spends: 0,
    handle: handleFor(`${vault.name}:${id}:${budget}`) };
  vault.envelopes.set(id, env);
  grantAcl(vault, env.handle, vault.owner, Infinity);
  return publicEnvelope(env);
}

// Branchless spend, mirroring FHE: approved = select(amount<=remaining && amount<=cap, amount, 0).
// No revert on insufficient budget -> no balance-probing side channel.
export function requestSpend(vault, { envelopeId, amountCusdt, payee, memo = "" }) {
  const env = vault.envelopes.get(envelopeId);
  req(env, "unknown envelope");
  req(isAddr(payee), "payee must be an address");
  const amount = toMicro(amountCusdt);
  req(amount > 0n, "amount must be > 0");
  const ok = amount <= env._remaining && amount <= env._cap; // FHE.and(FHE.le,FHE.le)
  const approved = ok ? amount : 0n;                          // FHE.select(ok, amount, 0)
  env._remaining -= approved;                                  // FHE.sub
  env.spends += 1;
  env.handle = handleFor(`${env.handle}:${approved}:${env.spends}`); // new handle per op
  grantAcl(vault, env.handle, vault.owner, Infinity);          // FHE.allowThis + allow(owner)
  return { dryRun: true, envelopeId, payee, memo,
    approvedHandle: handleFor(`spend:${envelopeId}:${env.spends}:${approved}`),
    settledMicro: approved.toString(), // model-only; on-chain this stays encrypted
    note: approved === 0n ? "sealed-zero: request exceeded cap/remaining, nothing leaked" : "sealed spend settled in cUSDT (dry-run)" };
}

// Seal a supplier invoice: amount encrypted, due date + counterparty public (screenable).
export function sealInvoice(vault, { id, counterparty, amountCusdt, dueIso }) {
  req(id && isAddr(counterparty), "id + counterparty address required");
  req(!vault.invoices.has(id), "invoice exists");
  const amount = toMicro(amountCusdt);
  req(amount > 0n, "amount must be > 0");
  req(!Number.isNaN(Date.parse(dueIso)), "dueIso must be a date");
  const inv = { id, counterparty, dueIso, _amount: amount, paid: false,
    handle: handleFor(`invoice:${id}:${amount}`) };
  vault.invoices.set(id, inv);
  grantAcl(vault, inv.handle, vault.owner, Infinity);
  grantAcl(vault, inv.handle, counterparty, Infinity); // counterparty can verify its own amount
  return publicInvoice(inv);
}

export function payInvoice(vault, { invoiceId, envelopeId }) {
  const inv = vault.invoices.get(invoiceId);
  req(inv && !inv.paid, "invoice unknown or already paid");
  const res = requestSpend(vault, { envelopeId, amountCusdt: fromMicro(inv._amount), payee: inv.counterparty, memo: `invoice:${invoiceId}` });
  if (BigInt(res.settledMicro) === inv._amount) inv.paid = true;
  return { ...res, invoiceId, paid: inv.paid };
}

// Selective disclosure: auditor gets time-boxed decrypt rights, never spend rights.
export function grantAcl(vault, handle, who, expiresAtMs) {
  req(isAddr(who), "grantee must be an address");
  if (!vault.acl.has(handle)) vault.acl.set(handle, new Map());
  vault.acl.get(handle).set(who.toLowerCase(), expiresAtMs);
}
export function revokeAcl(vault, handle, who) {
  vault.acl.get(handle)?.delete(String(who).toLowerCase());
}
export function canDecrypt(vault, handle, who, nowMs = Date.now()) {
  const exp = vault.acl.get(handle)?.get(String(who).toLowerCase());
  return exp !== undefined && nowMs < exp;
}
export function decryptEnvelope(vault, envelopeId, who, nowMs = Date.now()) {
  const env = vault.envelopes.get(envelopeId);
  req(env, "unknown envelope");
  req(canDecrypt(vault, env.handle, who, nowMs), "ACL: not authorized to decrypt");
  return { id: env.id, label: env.label, budgetCusdt: fromMicro(env._budget),
    remainingCusdt: fromMicro(env._remaining), perTxCapCusdt: fromMicro(env._cap), spends: env.spends };
}

// What a public explorer sees: parties, timing, handles — never amounts.
export const publicEnvelope = (env) => ({ id: env.id, label: env.label, remainingHandle: env.handle, spends: env.spends, amount: "encrypted (euint64 handle)" });
export const publicInvoice = (inv) => ({ id: inv.id, counterparty: inv.counterparty, dueIso: inv.dueIso, amountHandle: inv.handle, paid: inv.paid, amount: "encrypted (euint64 handle)" });
export function publicView(vault) {
  return { vault: vault.name, chainId: CHAIN.id, dryRun: true,
    envelopes: [...vault.envelopes.values()].map(publicEnvelope),
    invoices: [...vault.invoices.values()].map(publicInvoice) };
}

// Exact deployment plan (not executed): gates are explicit, no fake tx hashes.
export function deploymentPlan() {
  return { dryRun: true, chain: CHAIN, protocol: PROTOCOL, steps: [
    "Install @fhevm/solidity + Foundry template (docs.zama.org quickstart); contract inherits ZamaBscConfig.",
    "Compile contracts/SealVault.sol; test with @fhevm/forge cleartext/fork mode on BSC testnet (chain 97).",
    "Fund a fresh deployer with testnet BNB from a BSC testnet faucet (Paduka's wallet tap).",
    "Deploy SealVault to BSC testnet; record the real address + tx from the receipt.",
    "Wrap test USDT -> cUSDT via the confidential token registry wrapper (ERC-7984), approve SealVault as operator (setOperator).",
    "Frontend: @zama-fhe/sdk encrypts inputs client-side; decryption via relayer + EIP-712 permit for ACL holders only.",
    "Submit on HackQuest (English locale /en/) with deployed address, demo URL, 3-min video, X thread.",
  ], gates: ["No deployer key/funds used in this dry-run", "No contract deployed yet", "No cUSDT moved"] };
}
