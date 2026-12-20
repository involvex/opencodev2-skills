#!/usr/bin/env bun
// Freshness checker for OpenCode V2 skills.
// Offline by default. Pass --online to HEAD-check extracted https://opencode.ai/ links.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const ONLINE = process.argv.includes("--online");

const errors: string[] = [];
const warnings: string[] = [];

function walk(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === ".git") continue;
      walk(full, acc);
    } else if (/\.(md|ts|js|json)$/.test(name)) {
      acc.push(full);
    }
  }
  return acc;
}

const files = walk(ROOT);

for (const f of files) {
  const rel = relative(ROOT, f).replace(/\\/g, "/");
  const text = readFileSync(f, "utf8");

  const skipLiteral =
    rel === "scripts/check-freshness.ts" || rel.startsWith("tests/");

  if (!skipLiteral) {
    const stale = text.match(/opencode\.ai\/v2\/docs\//g);
    if (stale)
      errors.push(`${rel}: contains stale /v2/docs/ URL (${stale.length}x)`);
  }

  if (!skipLiteral && /2\.0\.20/.test(text))
    errors.push(`${rel}: contains stale "2.0.20" pin`);

  if (rel.startsWith("skills/opencode-rune-plugins/") && rel.endsWith(".md")) {
    if (/--!strict/.test(text))
      errors.push(`${rel}: Rune skill still references --!strict`);
    if (/init\.luau/.test(text))
      errors.push(`${rel}: Rune skill still references init.luau`);
    if (/contract 1\.11/.test(text))
      errors.push(`${rel}: Rune skill still pinned to contract 1.11`);
    if (/github\.com\/anomalyco\/opencode-rune/.test(text))
      errors.push(`${rel}: Rune skill still links the old opencode-rune repo`);
    if (/contract 1\.19/.test(text))
      errors.push(`${rel}: Rune skill still pinned to contract 1.19`);
  }
}

const skillDirs = readdirSync(join(ROOT, "skills"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

for (const dir of skillDirs) {
  const p = join(ROOT, "skills", dir, "SKILL.md");
  let content: string;
  try {
    content = readFileSync(p, "utf8");
  } catch {
    errors.push(`skills/${dir}: missing SKILL.md`);
    continue;
  }
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) {
    errors.push(`skills/${dir}/SKILL.md: missing frontmatter`);
    continue;
  }
  const fm = m[1];
  const nameM = fm.match(/^name:\s*(.+)$/m);
  const descM = fm.match(/^description:\s*(.+)$/m);
  if (!nameM || nameM[1].trim() !== dir)
    errors.push(`skills/${dir}/SKILL.md: frontmatter name must equal "${dir}"`);
  if (!descM || !descM[1].trim())
    errors.push(`skills/${dir}/SKILL.md: missing description`);
  else if (!/Use when/i.test(descM[1]))
    warnings.push(
      `skills/${dir}/SKILL.md: description lacks "Use when" trigger`,
    );
  if (dir !== "opencode-rune-plugins" && !/v2\.4\.5/.test(content))
    warnings.push(`skills/${dir}/SKILL.md: no v2.4.5 pin found`);
}

const readme = readFileSync(join(ROOT, "README.md"), "utf8");
for (const dir of skillDirs) {
  if (!readme.includes(dir))
    errors.push(`README.md: missing skill "${dir}" in table`);
}

if (ONLINE) {
  const linkRe = /https:\/\/opencode\.ai\/[A-Za-z0-9./_-]+/g;
  const seen = new Set<string>();
  for (const f of files.filter((x) => x.endsWith(".md"))) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(linkRe)) {
      const url = m[0].replace(/[.,)]$/, "");
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (!res.ok) warnings.push(`link check: ${url} -> ${res.status}`);
      } catch (e) {
        warnings.push(`link check: ${url} -> ${String(e)}`);
      }
    }
  }
}

console.log(`Checked ${files.length} files, ${skillDirs.length} skills.`);
if (warnings.length) {
  console.log("\nWarnings:");
  for (const w of warnings) console.log("  - " + w);
}
if (errors.length) {
  console.log("\nErrors:");
  for (const e of errors) console.log("  - " + e);
  process.exit(1);
}
console.log("\nFreshness check passed.");
