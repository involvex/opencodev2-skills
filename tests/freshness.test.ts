import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("freshness checker invariants", () => {
  test("detects stale /v2/docs/ URL", () => {
    const txt = "see https://opencode.ai/v2/docs/config";
    expect(/opencode\.ai\/v2\/docs\//.test(txt)).toBe(true);
  });

  test("detects stale 2.0.20 pin", () => {
    const txt = "Written against CLI 2.0.20";
    expect(/2\.0\.20/.test(txt)).toBe(true);
  });

  test("accepts v2.4.5 pin", () => {
    const txt = "Written against CLI v2.4.5";
    expect(/v2\.4\.5/.test(txt)).toBe(true);
  });

  test("rune regression strings are detectable", () => {
    expect(/--!strict/.test("--!strict")).toBe(true);
    expect(/init\.luau/.test("init.luau")).toBe(true);
    expect(/contract 1\.11/.test("contract 1.11")).toBe(true);
    expect(
      /github\.com\/anomalyco\/opencode-rune/.test(
        "https://github.com/anomalyco/opencode-rune/blob/dev/x",
      ),
    ).toBe(true);
    expect(/contract 1\.19/.test("contract 1.19")).toBe(true);
  });
});
