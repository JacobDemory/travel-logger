import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function assessAudit(report, lock, { production = false, now = Date.now() } = {}) {
  const findings = report?.vulnerabilities;
  if (report?.error || !findings || typeof findings !== "object" || Array.isArray(findings) ||
      report?.metadata?.vulnerabilities?.total !== Object.keys(findings).length ||
      !lock?.packages || !Number.isFinite(now)) {
    throw new Error("Invalid audit report, lockfile, or evaluation time.");
  }

  const allowed = [];
  const blocked = [];
  for (const name of Object.keys(findings)) {
    if (production) blocked.push(name + ": production findings cannot be exempted");
    else blocked.push(name + ": full audit finding");
  }
  return { allowed, blocked };
}

function getReport(production) {
  if (!process.env.npm_execpath) throw new Error("Run this check with npm run audit.");
  const result = spawnSync(process.execPath,
    [process.env.npm_execpath, "audit", "--json", ...(production ? ["--omit=dev"] : [])],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 120_000 });
  if (result.error || result.signal || ![0, 1].includes(result.status)) {
    throw new Error("npm audit could not complete; the check fails closed.");
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error("npm audit returned invalid JSON; the check fails closed.");
  }
}

export function run() {
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  for (const production of [true, false]) {
    const { blocked } = assessAudit(getReport(production), lock, { production });
    if (blocked.length) throw new Error(blocked.join("\n"));
    if (production) console.log("Production audit: zero vulnerabilities.");
    else console.log("Full audit: zero vulnerabilities.");
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    run();
  } catch (error) {
    console.error("Security audit failed: " + error.message);
    process.exitCode = 1;
  }
}
