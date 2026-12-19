import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../lib.mjs";

const OWNER = "0x1111111111111111111111111111111111111111";
const PAYEE = "0x2222222222222222222222222222222222222222";
const AUDITOR = "0x3333333333333333333333333333333333333333";
const mk = () => { const v = L.createVault({ owner: OWNER, name: "Acme Treasury" });
  L.sealEnvelope(v, { id: "ops", label: "Operations", budgetCusdt: 50000, perTxCapCusdt: 5000 }); return v; };

test("chain + protocol constants are BSC testnet 97", () => {
  assert.equal(L.CHAIN.id, 97);
  assert.match(L.PROTOCOL.acl, /^0x[0-9a-fA-F]{40}$/);
  assert.equal(L.PROTOCOL.relayerUrl, "https://relayer.testnet.zama.org");
});
test("micro conversion round-trips", () => { assert.equal(L.fromMicro(L.toMicro(12.5)), 12.5); });
test("envelope seals with opaque handle, public view hides amounts", () => {
  const v = mk(); const pub = L.publicView(v);
  assert.match(pub.envelopes[0].remainingHandle, /^0x[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(pub).includes("50000"), false);
});
test("spend within cap settles and reduces remaining", () => {
  const v = mk();
  const r = L.requestSpend(v, { envelopeId: "ops", amountCusdt: 1200, payee: PAYEE });
  assert.equal(r.settledMicro, L.toMicro(1200).toString());
  assert.equal(L.decryptEnvelope(v, "ops", OWNER).remainingCusdt, 48800);
});
test("spend above per-tx cap settles sealed-zero, no revert, no leak", () => {
  const v = mk();
  const r = L.requestSpend(v, { envelopeId: "ops", amountCusdt: 9000, payee: PAYEE });
  assert.equal(r.settledMicro, "0");
  assert.equal(L.decryptEnvelope(v, "ops", OWNER).remainingCusdt, 50000);
});
test("spend above remaining settles sealed-zero", () => {
  const v = L.createVault({ owner: OWNER, name: "Treasury" });
  L.sealEnvelope(v, { id: "a", label: "A", budgetCusdt: 100, perTxCapCusdt: 100 });
  L.requestSpend(v, { envelopeId: "a", amountCusdt: 80, payee: PAYEE });
  assert.equal(L.requestSpend(v, { envelopeId: "a", amountCusdt: 50, payee: PAYEE }).settledMicro, "0");
});
test("handle rotates after every spend (new ciphertext handle)", () => {
  const v = mk(); const h0 = L.publicView(v).envelopes[0].remainingHandle;
  L.requestSpend(v, { envelopeId: "ops", amountCusdt: 10, payee: PAYEE });
  assert.notEqual(L.publicView(v).envelopes[0].remainingHandle, h0);
  assert.equal(L.decryptEnvelope(v, "ops", OWNER).remainingCusdt, 49990); // ACL re-granted
});
test("stranger cannot decrypt; auditor grant is time-boxed and revocable", () => {
  const v = mk(); const h = L.publicView(v).envelopes[0].remainingHandle;
  assert.throws(() => L.decryptEnvelope(v, "ops", AUDITOR), /ACL/);
  L.grantAcl(v, h, AUDITOR, 2000);
  assert.equal(L.decryptEnvelope(v, "ops", AUDITOR, 1000).budgetCusdt, 50000);
  assert.throws(() => L.decryptEnvelope(v, "ops", AUDITOR, 3000), /ACL/); // expired
  L.revokeAcl(v, h, AUDITOR);
  assert.equal(L.canDecrypt(v, h, AUDITOR, 1000), false);
});
test("invoice seals amount, counterparty public, pay settles from envelope", () => {
  const v = mk();
  const inv = L.sealInvoice(v, { id: "inv-1", counterparty: PAYEE, amountCusdt: 2500, dueIso: "2027-01-10" });
  assert.equal(JSON.stringify(inv).includes("2500"), false);
  const r = L.payInvoice(v, { invoiceId: "inv-1", envelopeId: "ops" });
  assert.equal(r.paid, true);
  assert.equal(L.decryptEnvelope(v, "ops", OWNER).remainingCusdt, 47500);
  assert.throws(() => L.payInvoice(v, { invoiceId: "inv-1", envelopeId: "ops" }), /already paid/);
});
test("invoice above cap stays unpaid (sealed-zero)", () => {
  const v = mk();
  L.sealInvoice(v, { id: "big", counterparty: PAYEE, amountCusdt: 9999, dueIso: "2027-01-10" });
  assert.equal(L.payInvoice(v, { invoiceId: "big", envelopeId: "ops" }).paid, false);
});
test("validation rejects bad addresses, caps, duplicates", () => {
  assert.throws(() => L.createVault({ owner: "nope", name: "X" }));
  const v = mk();
  assert.throws(() => L.sealEnvelope(v, { id: "ops", label: "dup", budgetCusdt: 1, perTxCapCusdt: 1 }));
  assert.throws(() => L.sealEnvelope(v, { id: "b", label: "B", budgetCusdt: 10, perTxCapCusdt: 20 }));
  assert.throws(() => L.requestSpend(v, { envelopeId: "ops", amountCusdt: 1, payee: "bad" }));
  assert.throws(() => L.requestSpend(v, { envelopeId: "ghost", amountCusdt: 1, payee: PAYEE }));
});
test("deployment plan is honest: dry-run, gates listed, no fake tx", () => {
  const p = L.deploymentPlan();
  assert.equal(p.dryRun, true);
  assert.ok(p.gates.some((g) => /No contract deployed/.test(g)));
  assert.equal(JSON.stringify(p).match(/0x[0-9a-f]{64}/), null);
});
