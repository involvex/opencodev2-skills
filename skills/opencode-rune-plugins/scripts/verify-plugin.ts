#!/usr/bin/env bun
/**
 * Check an OpenCode (Rune) plugin folder without starting the app.
 *
 * This is the fast, offline half of `writing-a-plugin.md` §7: it parses plugin.toml, verifies
 * the folder shape, `--!strict`, require paths, locales, store declarations, service names and
 * semantic color tokens. Run luau-lsp, selene and stylua for the other half.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

const MANIFEST_KEYS = new Set([
  "id",
  "name",
  "version",
  "contract",
  "description",
  "entry",
  "app",
  "os",
  "channels",
  "authors",
  "homepage",
  "license",
  "stores",
  "settings_search",
]);

const PLATFORMS = new Set(["windows", "macos", "linux", "web"]);
const CHANNELS = new Set(["local", "dev", "beta", "prod"]);
const STORE_SCOPES = new Set(["global", "session"]);

const SERVICES_WINDOW = new Set([
  "Sessions",
  "Models",
  "Server",
  "Servers",
  "Http",
  "Process",
  "Store",
  "Contracts",
  "Console",
  "Toast",
  "Popover",
  "Dialog",
  "Menu",
  "Layout",
  "Links",
  "Commands",
  "Theme",
  "App",
  "System",
  "Notifications",
  "Workspace",
  "Diff",
  "Terminal",
  "Browser",
  "Composer",
  "Office",
  "Updater",
  "Diagnostics",
  "Power",
  "Qr",
  "Images",
  "I18n",
]);

const SERVICES_APP = new Set([
  "Sessions",
  "Models",
  "Server",
  "Servers",
  "Http",
  "Process",
  "Store",
  "Contracts",
  "Console",
  "Toast",
  "Theme",
  "App",
  "System",
  "Notifications",
  "Workspace",
  "Terminal",
  "Updater",
  "Diagnostics",
  "Power",
  "Qr",
  "Askpass",
  "I18n",
]);

const TOKENS = new Set([
  "bg-base",
  "bg-weak",
  "bg-strong",
  "surface-1",
  "surface-2",
  "surface-3",
  "surface-4",
  "surface-hover",
  "surface-press",
  "surface-selected",
  "surface-inverse",
  "text-strong",
  "text-base",
  "text-weak",
  "text-weaker",
  "text-muted",
  "text-faint",
  "text-chrome",
  "text-on-accent",
  "text-interactive",
  "icon-strong",
  "icon-base",
  "icon-weak",
  "icon-weaker",
  "icon-on-accent",
  "border-strong",
  "border-base",
  "border-weak",
  "border-focus",
  "accent",
  "accent-hover",
  "accent-subtle",
  "status-success",
  "status-warning",
  "status-danger",
  "status-info",
  "status-success-bg",
  "status-warning-bg",
  "status-danger-bg",
  "status-info-bg",
  "status-danger-strong",
  "avatar-orange",
  "avatar-yellow",
  "avatar-cyan",
  "avatar-green",
  "avatar-red",
  "avatar-pink",
  "avatar-blue",
  "avatar-purple",
  "avatar-text",
  "avatar-ring",
]);

// Note: `placeholder` is a Color on ui.image but a string on ui.field, so it is not checked.
const COLOR_PROPS = /\b(color|fill|border|hover|press)\s*=\s*"([^"]+)"/g;
const SERVICE_USE = /ctx:GetService\(\s*"([^"]+)"\s*\)/g;
const STORE_USE = /Store:(?:Session)?Value\(\s*"([^"]+)"\s*[,)]/g;
const I18N_USE = /I18n:T\(\s*"([^"]+)"/g;
const REQUIRE_USE = /require\(\s*"([^"]+)"\s*\)/g;
const PLACEHOLDER = /\{\{[a-zA-Z][a-zA-Z0-9]*\}\}/g;

type Level = "error" | "warning";
type Issue = { level: Level; file: string; line?: number; message: string };

type CheckResult = {
  folder: string;
  id: string;
  contract: string;
  files: string[];
  issues: Issue[];
};

function lineOf(content: string, index: number): number {
  return content.slice(0, index).split("\n").length;
}

function listFiles(root: string, prefix = ""): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, prefix), {
    withFileTypes: true,
  })) {
    const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      out.push(...listFiles(root, rel));
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
  return out;
}

function isAllowedFile(file: string): boolean {
  if (
    file === "plugin.toml" ||
    file === ".luaurc" ||
    file === "plugin.schema.json"
  )
    return true;
  if (file === "opencode.d.luau") return true;
  if (/\.luau$/.test(file)) return true;
  if (file.startsWith("locales/") && file.endsWith(".json")) return true;
  if (file.startsWith("icons/") && file.endsWith(".svg")) return true;
  if (file.startsWith("types/") && file.endsWith(".luau")) return true;
  if (file === "stylua.toml" || file === "selene.toml") return true;
  return false;
}

function checkManifest(
  folder: string,
  files: string[],
  issues: Issue[],
): Record<string, unknown> | null {
  const file = "plugin.toml";
  if (!files.includes(file)) {
    issues.push({ level: "error", file, message: "plugin.toml is missing" });
    return null;
  }
  let manifest: Record<string, unknown>;
  try {
    manifest = Bun.TOML.parse(
      readFileSync(join(folder, file), "utf8"),
    ) as Record<string, unknown>;
  } catch (error) {
    issues.push({
      level: "error",
      file,
      message: `plugin.toml does not parse: ${(error as Error).message}`,
    });
    return null;
  }

  for (const key of Object.keys(manifest)) {
    if (!MANIFEST_KEYS.has(key)) {
      issues.push({
        level: "warning",
        file,
        message: `unknown key "${key}" (hosts ignore unknown optional keys)`,
      });
    }
  }
  for (const key of ["id", "name", "version", "contract"]) {
    if (
      typeof manifest[key] !== "string" ||
      (manifest[key] as string).length === 0
    ) {
      issues.push({
        level: "error",
        file,
        message: `required key "${key}" is missing or empty`,
      });
    }
  }

  const id = String(manifest.id ?? "");
  if (id !== "" && !/^[a-z][a-z0-9-]{0,63}$/.test(id)) {
    issues.push({
      level: "error",
      file,
      message: `id "${id}" must be lowercase letters, digits and hyphens`,
    });
  }
  if (id !== "" && id !== basename(folder)) {
    issues.push({
      level: "warning",
      file,
      message: `id "${id}" does not match the folder name "${basename(folder)}" (idiomatic: plugins/<id>/)`,
    });
  }
  const contract = String(manifest.contract ?? "");
  if (contract !== "" && !/^\d+\.\d+$/.test(contract)) {
    issues.push({
      level: "error",
      file,
      message: `contract "${contract}" must look like "1.0"`,
    });
  }
  const version = String(manifest.version ?? "");
  if (
    version !== "" &&
    !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)
  ) {
    issues.push({
      level: "error",
      file,
      message: `version "${version}" must be semver`,
    });
  }

  const entry = String(manifest.entry ?? "init.luau");
  if (!files.includes(entry)) {
    issues.push({
      level: "error",
      file,
      message: `entry "${entry}" does not exist`,
    });
  }
  const app = manifest.app;
  if (app !== undefined) {
    if (typeof app !== "string" || !files.includes(app)) {
      issues.push({
        level: "error",
        file,
        message: `app "${String(app)}" does not exist`,
      });
    }
  }
  for (const platform of (manifest.os as unknown[]) ?? []) {
    if (!PLATFORMS.has(String(platform))) {
      issues.push({
        level: "error",
        file,
        message: `unknown os value "${String(platform)}"`,
      });
    }
  }
  for (const channel of (manifest.channels as unknown[]) ?? []) {
    if (!CHANNELS.has(String(channel))) {
      issues.push({
        level: "error",
        file,
        message: `unknown channel value "${String(channel)}"`,
      });
    }
  }

  const stores = (manifest.stores as Record<string, unknown>[]) ?? [];
  if (!Array.isArray(stores)) {
    issues.push({
      level: "error",
      file,
      message: "stores must be an array of tables",
    });
  } else {
    const seen = new Set<string>();
    for (const store of stores) {
      const name = String(store?.name ?? "");
      if (name === "") {
        issues.push({
          level: "error",
          file,
          message: "a [[stores]] entry has no name",
        });
        continue;
      }
      if (seen.has(name))
        issues.push({
          level: "error",
          file,
          message: `store "${name}" is declared twice`,
        });
      seen.add(name);
      const scope = String(store?.scope ?? "global");
      if (!STORE_SCOPES.has(scope)) {
        issues.push({
          level: "error",
          file,
          message: `store "${name}" has unknown scope "${scope}"`,
        });
      }
    }
  }

  const searches =
    (manifest.settings_search as Record<string, unknown>[]) ?? [];
  if (!Array.isArray(searches)) {
    issues.push({
      level: "error",
      file,
      message: "settings_search must be an array of tables",
    });
  } else {
    for (const search of searches) {
      for (const key of ["id", "page", "title"]) {
        if (String(search?.[key] ?? "") === "") {
          issues.push({
            level: "error",
            file,
            message: `a [[settings_search]] entry has no ${key}`,
          });
        }
      }
    }
  }

  return manifest;
}

function checkSchemaLine(folder: string, issues: Issue[]): void {
  const file = "plugin.toml";
  const first = readFileSync(join(folder, file), "utf8").split("\n")[0] ?? "";
  const match = first.match(/^#:schema\s+(.+)$/);
  if (!match) return;
  const target = resolve(folder, match[1]!.trim());
  if (!existsSync(target)) {
    issues.push({
      level: "warning",
      file,
      message: `#:schema points at a missing file: ${match[1]}`,
    });
  }
}

function checkFiles(
  folder: string,
  files: string[],
  manifest: Record<string, unknown> | null,
  issues: Issue[],
): void {
  for (const file of files) {
    if (!isAllowedFile(file)) {
      issues.push({
        level: "warning",
        file,
        message:
          "the app reads only plugin.toml, *.luau, .luaurc, locales/*.json and icons/*.svg",
      });
    }
  }

  const entry = String(manifest?.entry ?? "init.luau");
  const app = typeof manifest?.app === "string" ? manifest.app : null;
  const entries = new Set(
    [entry, app].filter((value): value is string => value !== null),
  );
  const declaredStores = new Set(
    ((manifest?.stores as Record<string, unknown>[]) ?? []).map((store) =>
      String(store?.name ?? ""),
    ),
  );
  const usedStores = new Set<string>();
  const enKeys = new Set<string>();
  const usedKeys = new Set<string>();

  for (const file of files.filter((name) => name.endsWith(".luau"))) {
    const content = readFileSync(join(folder, file), "utf8");
    const firstCode =
      content.split("\n").find((line) => line.trim() !== "") ?? "";
    if (!firstCode.trimStart().startsWith("--!strict")) {
      issues.push({
        level: "error",
        file,
        message: "must start with --!strict",
      });
    }

    for (const match of content.matchAll(PLACEHOLDER)) {
      issues.push({
        level: "error",
        file,
        line: lineOf(content, match.index ?? 0),
        message: `unfilled scaffold placeholder ${match[0]}`,
      });
    }

    for (const match of content.matchAll(REQUIRE_USE)) {
      const path = match[1]!;
      const line = lineOf(content, match.index ?? 0);
      if (entries.has(file) && path.startsWith("./")) {
        issues.push({
          level: "error",
          file,
          line,
          message: `"${path}" steps out of the plugin folder from the entry file; use "@self/${path.slice(2)}"`,
        });
      }
      if (!entries.has(file) && path.startsWith("@self/")) {
        issues.push({
          level: "error",
          file,
          line,
          message: `"${path}" resolves under ${file.replace(/\.luau$/, "")}/ from a module; use "./${path.slice(7)}"`,
        });
      }
    }

    for (const match of content.matchAll(SERVICE_USE)) {
      const name = match[1]!;
      const line = lineOf(content, match.index ?? 0);
      const inApp = file === app;
      if (inApp && !SERVICES_APP.has(name)) {
        issues.push({
          level: "error",
          file,
          line,
          message: `service "${name}" is not available in the app half`,
        });
      } else if (!SERVICES_WINDOW.has(name)) {
        issues.push({
          level: "error",
          file,
          line,
          message: `unknown service "${name}"`,
        });
      }
    }

    for (const match of content.matchAll(STORE_USE)) {
      usedStores.add(match[1]!);
    }
    for (const match of content.matchAll(I18N_USE)) {
      usedKeys.add(match[1]!);
    }
    for (const match of content.matchAll(COLOR_PROPS)) {
      const value = match[2]!;
      const line = lineOf(content, match.index ?? 0);
      if (value.startsWith("#")) {
        issues.push({
          level: "error",
          file,
          line,
          message: `literal color "${value}" is ignored; use ui.hex("${value}") or a semantic token`,
        });
      } else if (!TOKENS.has(value)) {
        issues.push({
          level: "error",
          file,
          line,
          message: `unknown color token "${value}" (use a semantic token or ui.hex)`,
        });
      }
    }
  }

  for (const name of usedStores) {
    if (!declaredStores.has(name)) {
      issues.push({
        level: "warning",
        file: "plugin.toml",
        message: `Store value "${name}" is not declared under [[stores]] (declaration documents it for search and review)`,
      });
    }
  }
  for (const name of declaredStores) {
    if (name !== "" && !usedStores.has(name)) {
      issues.push({
        level: "warning",
        file: "plugin.toml",
        message: `store "${name}" is declared but never used`,
      });
    }
  }

  const localesDir = join(folder, "locales");
  if (existsSync(localesDir) && statSync(localesDir).isDirectory()) {
    for (const file of files.filter(
      (name) => name.startsWith("locales/") && name.endsWith(".json"),
    )) {
      let catalog: Record<string, unknown>;
      try {
        catalog = JSON.parse(
          readFileSync(join(folder, file), "utf8"),
        ) as Record<string, unknown>;
      } catch (error) {
        issues.push({
          level: "error",
          file,
          message: `does not parse: ${(error as Error).message}`,
        });
        continue;
      }
      if (
        typeof catalog !== "object" ||
        catalog === null ||
        Array.isArray(catalog)
      ) {
        issues.push({
          level: "error",
          file,
          message: "must be a flat JSON object of message keys",
        });
        continue;
      }
      for (const [key, value] of Object.entries(catalog)) {
        if (typeof value !== "string") {
          issues.push({
            level: "error",
            file,
            message: `"${key}" must be a string`,
          });
        }
        if (key.includes(".") && value === "") {
          issues.push({ level: "warning", file, message: `"${key}" is empty` });
        }
      }
      for (const key of Object.keys(catalog)) {
        const base = key.replace(/\.(zero|one|two|few|many|other)$/, "");
        if (base !== key) {
          const hasOther = `${base}.other` in catalog || base in catalog;
          if (!hasOther) {
            issues.push({
              level: "warning",
              file,
              message: `plural key "${key}" has no "${base}.other" or "${base}" fallback`,
            });
          }
        }
      }
      if (file === "locales/en.json") {
        for (const key of Object.keys(catalog)) enKeys.add(key);
      }
    }
    for (const key of usedKeys) {
      if (enKeys.size > 0 && !enKeys.has(key) && !enKeys.has(`${key}.other`)) {
        issues.push({
          level: "warning",
          file: "locales/en.json",
          message: `I18n:T("${key}") is not in en.json; it falls back to a host key or the key itself`,
        });
      }
    }
    for (const key of enKeys) {
      const base = key.replace(/\.(zero|one|two|few|many|other)$/, "");
      if (!usedKeys.has(key) && !usedKeys.has(base)) {
        issues.push({
          level: "warning",
          file: "locales/en.json",
          message: `message "${key}" is never used`,
        });
      }
    }
  } else if (usedKeys.size > 0) {
    issues.push({
      level: "warning",
      file: "locales",
      message: "I18n:T is used but locales/en.json is missing",
    });
  }
}

/** Check a plugin folder. */
export function verifyPlugin(folder: string): CheckResult {
  const root = resolve(folder);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`${folder} is not a folder`);
  }
  const issues: Issue[] = [];
  const files = listFiles(root).sort();
  const manifest = checkManifest(root, files, issues);
  if (manifest) checkSchemaLine(root, issues);
  checkFiles(root, files, manifest, issues);
  return {
    folder: root,
    id: String(manifest?.id ?? ""),
    contract: String(manifest?.contract ?? ""),
    files,
    issues,
  };
}

function printResult(result: CheckResult): void {
  const errors = result.issues.filter((issue) => issue.level === "error");
  const warnings = result.issues.filter((issue) => issue.level === "warning");
  for (const issue of [...errors, ...warnings]) {
    const at =
      issue.line === undefined ? issue.file : `${issue.file}:${issue.line}`;
    process.stdout.write(
      `${issue.level === "error" ? "error" : "warn"}  ${at}  ${issue.message}\n`,
    );
  }
  process.stdout.write(
    `\n${result.id || "(no id)"} target=${result.contract || "?"} ${errors.length} error(s), ${warnings.length} warning(s)\n`,
  );
}

function main(): void {
  const args = process.argv.slice(2);
  let json = false;
  let strict = false;
  const positionals: string[] = [];
  for (const arg of args) {
    if (arg === "--json") json = true;
    else if (arg === "--strict") strict = true;
    else if (arg === "-h" || arg === "--help") {
      process.stdout.write(
        `Usage: bun verify-plugin.ts <plugin-folder> [--json] [--strict]\n\n` +
          `Checks plugin.toml, --!strict, require paths, services, color tokens, stores and locales.\n` +
          `--strict treats warnings as failures.\n`,
      );
      return;
    } else if (arg.startsWith("-")) {
      process.stderr.write(`error: unknown option ${arg}\n`);
      process.exit(1);
    } else positionals.push(arg);
  }
  if (positionals.length !== 1) {
    process.stderr.write("error: expected one <plugin-folder>\n");
    process.exit(1);
  }

  let result: CheckResult;
  try {
    result = verifyPlugin(positionals[0]!);
  } catch (error) {
    process.stderr.write(`error: ${(error as Error).message}\n`);
    process.exit(1);
  }
  if (json) {
    process.stdout.write(
      `${JSON.stringify({ ok: result.issues.every((issue) => issue.level !== "error"), ...result }, null, 2)}\n`,
    );
  } else {
    printResult(result);
  }
  const failed = result.issues.some(
    (issue) => issue.level === "error" || (strict && issue.level === "warning"),
  );
  if (failed) process.exit(1);
}

if (import.meta.main) main();
