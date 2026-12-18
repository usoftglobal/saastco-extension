import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeBilledSeats,
  calculateToolAnnualTco,
  calculateStackTco,
  formatUsd,
} from "../src/calculator.js";
import { SAAS_TOOLS } from "../src/data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function readPngDimensions(filePath) {
  const buf = readFileSync(filePath);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buf.subarray(0, 8).equals(sig), `${filePath} must be a valid PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe("SaaSTCO annual TCO math", () => {
  it("computes seat-bucket rounding for monday CRM and Asana", () => {
    const monday = SAAS_TOOLS.find((t) => t.id === "monday-crm");
    const asana = SAAS_TOOLS.find((t) => t.id === "asana");
    assert.ok(monday && asana);

    assert.equal(computeBilledSeats(monday, 1), 3);
    assert.equal(computeBilledSeats(monday, 6), 10);
    assert.equal(computeBilledSeats(asana, 6), 10);
    assert.equal(computeBilledSeats(asana, 15), 15);
  });

  it("decomposes Slack base seats + AI add-on + SSO tax accurately", () => {
    const slack = SAAS_TOOLS.find((t) => t.id === "slack");
    assert.ok(slack);
    // 10 seats annual: base = 10 * 7.25 * 12 = $870; AI = 10 * 10 * 12 = $1200; SSO = 10 * 5.25 * 12 = $630 => $2,700
    const res = calculateToolAnnualTco(slack, {
      seats: 10,
      billingCycle: "annual",
      includeAi: true,
      includeSso: true,
      includeHiddenFees: true,
    });
    assert.equal(res.activeBaseAnnual, 870);
    assert.equal(res.aiAnnual, 1200);
    assert.equal(res.ssoAnnual, 630);
    assert.equal(res.totalAnnualTco, 2700);
  });

  it("avoids double-counting Notion AI when Business SAML SSO tier is active", () => {
    const notion = SAAS_TOOLS.find((t) => t.id === "notion");
    assert.ok(notion);
    // 10 seats: Plus $10/seat ($1,200) + Business SSO $10/seat ($1,200) = $2,400 (AI bundled in Business!)
    const res = calculateToolAnnualTco(notion, {
      seats: 10,
      billingCycle: "annual",
      includeAi: true,
      includeSso: true,
      includeHiddenFees: true,
    });
    assert.equal(res.activeBaseAnnual, 1200);
    assert.equal(res.ssoAnnual, 1200);
    assert.equal(res.aiAnnual, 0);
    assert.equal(res.totalAnnualTco, 2400);
  });

  it("includes RingCentral 18% US telecom tax and aggregates multi-tool stack", () => {
    const stack = calculateStackTco(["slack", "notion", "hubspot", "ringcentral"], {
      seats: 15,
      billingCycle: "annual",
      includeAi: true,
      includeSso: true,
      includeHiddenFees: true,
    });
    assert.equal(stack.selectedCount, 4);
    assert.ok(stack.totalAnnualTco > stack.activeBaseAnnual);
    assert.ok(stack.hiddenFeesAnnual > 1500);
    assert.equal(formatUsd(12345.6, 0), "$12,346");
  });
});

describe("Manifest V3 package & Chrome Web Store compliance", () => {
  it("builds valid MV3 manifest with zero permissions, crisp icons, and clean zip", () => {
    const manifest = JSON.parse(readFileSync(path.join(rootDir, "dist/manifest.json"), "utf8"));
    assert.equal(manifest.manifest_version, 3);
    assert.deepEqual(manifest.permissions, []);
    assert.equal(manifest.host_permissions, undefined);
    assert.equal(manifest.content_scripts, undefined);
    assert.equal(manifest.action.default_popup, "popup.html");

    for (const size of [16, 32, 48, 128]) {
      const iconPath = path.join(rootDir, `dist/icons/icon${size}.png`);
      assert.ok(existsSync(iconPath), `Missing icon${size}.png`);
      assert.deepEqual(readPngDimensions(iconPath), { width: size, height: size });
    }

    const html = readFileSync(path.join(rootDir, "dist/popup.html"), "utf8");
    assert.ok(!/https?:\/\/[^"']+\.js/i.test(html), "Must not load remote JS");

    const zipPath = path.join(rootDir, "release", `saastco-extension-v${manifest.version}.zip`);
    assert.ok(existsSync(zipPath), `Expected zip at ${zipPath}`);
    assert.ok(statSync(zipPath).size > 2_000);

    const entries = execFileSync("unzip", ["-Z1", zipPath], { encoding: "utf8" })
      .trim()
      .split(/\r?\n/);

    for (const required of [
      "manifest.json",
      "popup.html",
      "popup.js",
      "calculator.js",
      "data.js",
      "styles.css",
      "icons/icon16.png",
      "icons/icon32.png",
      "icons/icon48.png",
      "icons/icon128.png",
    ]) {
      assert.ok(entries.includes(required), `Zip missing ${required}`);
    }
    for (const entry of entries) {
      assert.ok(!entry.startsWith(".git"), `Junk file in zip: ${entry}`);
      assert.ok(!entry.includes("node_modules"), `node_modules in zip: ${entry}`);
    }
  });
});
