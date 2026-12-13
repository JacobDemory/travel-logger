import assert from "node:assert/strict";
import test from "node:test";
import { assessAudit } from "./audit.mjs";

const lock = { packages: {} };
const report = vulnerabilities => ({
  vulnerabilities,
  metadata: { vulnerabilities: { total: Object.keys(vulnerabilities).length } },
});

test("rejects development and production findings without exceptions", () => {
  const finding = report({ picomatch: { severity: "high" } });
  assert.equal(assessAudit(finding, lock).blocked.length, 1);
  assert.equal(assessAudit(finding, lock, { production: true }).blocked.length, 1);
});

test("accepts clean reports and rejects malformed reports", () => {
  assert.deepEqual(assessAudit(report({}), lock).blocked, []);
  assert.throws(() => assessAudit({ error: {} }, lock));
});
