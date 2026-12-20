#!/usr/bin/env bun
/**
 * Scaffold an OpenCode (Rune) Luau plugin folder.
 *
 * A Rune plugin is a folder of CommonJS JavaScript and a `plugin.toml`; nothing is compiled and
 * saving a file reloads it. This writes the folder and nothing else: it never deletes files,
 * and it refuses to overwrite an existing plugin unless `--force` is passed.
 *
 * Docs: https://github.com/anomalyco/opencode/blob/dev/packages/desktop/docs/writing-a-plugin.md
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const HERE = import.meta.dir;
const TEMPLATES = resolve(HERE, "..", "assets", "templates");
const DEFAULT_CONTRACT = "1.22";
const DEFAULT_TYPES = "../types";

export type ScaffoldOptions = {
  /** Plugin id: lowercase kebab-case, also the folder name. */
  id: string;
  /** Display name. Defaults to the id in Title Case. */
  title?: string;
  /** One sentence about what the plugin adds. */
  description?: string;
  /** The plugin's own version. */
  version?: string;
  /** Contract version the plugin targets, such as "1.0". */
  contract?: string;
  /** Folder to create the plugin in. Defaults to ./plugins. */
  dir?: string;
  /** Value after `#:schema `. Pass "" to omit the line. Detected when omitted. */
  schema?: string;
  /** Path from the plugin folder to the generated `types/` folder (for .luaurc). */
  types?: string;
  /** Also write an extra module file named <name>.luau. */
  module?: string;
  /** Also write app.luau (the app half). */
  app?: boolean;
  /** Also write dialog.luau and register it from the window half. */
  dialog?: boolean;
  /** Also write icons/icon.svg and use it for the panel. */
  icon?: boolean;
  /** Also write .luaurc for a standalone plugin folder. */
  luaurc?: boolean;
  /** Overwrite generated files that already exist. */
  force?: boolean;
};

export type ScaffoldResult = {
  target: string;
  files: string[];
  contract: string;
  schema: string;
  repoMode: boolean;
  skipped: string[];
};

type Parsed = {
  options?: ScaffoldOptions;
  print: boolean;
  json: boolean;
};

const VALUE_FLAGS = new Set([
  "title",
  "description",
  "version",
  "contract",
  "dir",
  "schema",
  "types",
  "module",
]);
const BOOLEAN_FLAGS = new Set([
  "app",
  "dialog",
  "icon",
  "luaurc",
  "force",
  "print",
  "dry-run",
  "json",
]);

function usage(): string {
  return `Usage: bun new-plugin.ts <id> [options]

Scaffold an OpenCode (Rune) Luau plugin folder.

Arguments:
  <id>                lowercase kebab-case, also the folder name (^[a-z][a-z0-9-]{0,63}$)

Options:
  --title <text>      display name (default: the id in Title Case)
  --description <s>   one sentence about the plugin
  --version <semver>  the plugin's own version (default: 0.1.0)
  --contract <1.22>   contract the plugin targets (default: 1.22)
  --dir <path>        folder to create the plugin in (default: ./plugins; in-repo: packages/desktop/plugins)
  --schema <path>     value after "#:schema "; "" omits it (default: detected)
  --types <path>      path from the plugin folder to types/ for .luaurc (default: ../types)
  --module <name>     also write <name>.luau (kebab-case module file)
  --app               also write app.luau (process-wide half)
  --dialog            also write dialog.js and register it from init.js
  --icon              also write icons/icon.svg and use it for the panel
  --luaurc            also write .luaurc (standalone plugin folder)
  --force             overwrite generated files that already exist
  --print, --dry-run  print the files instead of writing them
  --json              machine-readable result
  -h, --help          this help

Examples:
  bun new-plugin.ts session-stats --dir plugins
  bun new-plugin.ts my-tool --app --dialog --icon
  bun new-plugin.ts my-tool --luaurc --types ./types --dir ~/plugins
`;
}

function splitFlag(arg: string): [string, string | undefined] {
  const at = arg.indexOf("=");
  return at === -1 ? [arg, undefined] : [arg.slice(0, at), arg.slice(at + 1)];
}

function parse(argv: string[]): Parsed {
  const options: ScaffoldOptions = { id: "" };
  const positionals: string[] = [];
  let print = false;
  let json = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "-h" || arg === "--help" || arg === "help") {
      process.stdout.write(usage());
      process.exit(0);
    }
    if (!arg.startsWith("-")) {
      positionals.push(arg);
      continue;
    }
    const [name, inline] = splitFlag(arg);
    const key = name.replace(/^--/, "");
    if (!VALUE_FLAGS.has(key) && !BOOLEAN_FLAGS.has(key)) {
      throw new Error(`unknown option: ${name}`);
    }
    if (BOOLEAN_FLAGS.has(key)) {
      if (inline !== undefined) throw new Error(`${name} takes no value`);
      if (key === "print" || key === "dry-run") print = true;
      else if (key === "json") json = true;
      else
        options[key as "app" | "dialog" | "icon" | "luaurc" | "force"] = true;
      continue;
    }
    const value = inline ?? argv[++i];
    if (value === undefined) throw new Error(`${name} needs a value`);
    options[
      key as
        | "title"
        | "description"
        | "version"
        | "contract"
        | "dir"
        | "schema"
        | "types"
        | "module"
    ] = value;
  }

  if (positionals.length !== 1) {
    throw new Error(
      positionals.length === 0
        ? "missing <id>"
        : `expected one <id>, got ${positionals.length}`,
    );
  }
  options.id = positionals[0]!;
  return { options, print, json };
}

function validate(options: ScaffoldOptions): void {
  const id = options.id;
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(id)) {
    throw new Error(
      `id "${id}" must be lowercase kebab-case: ^[a-z][a-z0-9-]{0,63}$`,
    );
  }
  if (id.endsWith("-") || id.includes("--")) {
    throw new Error(`id "${id}" must not end with a hyphen or repeat one`);
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id)) {
    throw new Error(
      `id "${id}" is a reserved Windows device name; pick another`,
    );
  }
  if (options.contract !== undefined && !/^\d+\.\d+$/.test(options.contract)) {
    throw new Error(`contract "${options.contract}" must look like "1.0"`);
  }
  if (
    options.version !== undefined &&
    !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(options.version)
  ) {
    throw new Error(
      `version "${options.version}" must be semver, such as "0.1.0"`,
    );
  }
  if (
    options.module !== undefined &&
    !/^[a-z][a-z0-9-]{0,63}$/.test(options.module)
  ) {
    throw new Error(
      `module "${options.module}" must be lowercase kebab-case: ^[a-z][a-z0-9-]{0,63}$`,
    );
  }
  if (options.schema !== undefined && /[\r\n]/.test(options.schema)) {
    throw new Error("schema must be a single line");
  }
}

function titleFor(id: string): string {
  return id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function tomlString(text: string): string {
  return oneLine(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function render(template: string, values: Record<string, string>): string {
  let out = readFileSync(join(TEMPLATES, template), "utf8");
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{{${key}}}`, value);
  }
  const leftover = out.match(/\{\{[a-zA-Z][a-zA-Z0-9]*\}\}/);
  if (leftover)
    throw new Error(
      `template ${template} left placeholder ${leftover[0]} unfilled`,
    );
  return out;
}

function detectSchema(dir: string, id: string): string {
  if (existsSync(join(resolve(dir), "plugin.schema.json")))
    return "../plugin.schema.json";
  if (existsSync(join(resolve(dir, id), "plugin.schema.json")))
    return "./plugin.schema.json";
  return "";
}

function localeMessages(
  id: string,
  title: string,
  app: boolean,
  dialog: boolean,
): Record<string, string> {
  const messages: Record<string, string> = {
    group: title,
    "command.open": `${title}: Toggle panel`,
    "command.open.description": `Open the ${title} panel`,
    "panel.title": title,
    "panel.description": `What ${title} adds, in one line`,
    "panel.hint":
      "This panel is yours: add rows, buttons and server reads here.",
    "panel.action": "Add one",
    "panel.count": "{{formatted}} clicks so far",
    "panel.count.one": "{{formatted}} click so far",
    "panel.count.other": "{{formatted}} clicks so far",
    "setting.show-hint.title": "Show the getting-started hint",
    "setting.show-hint.description": `Show the hint at the top of the ${title} panel`,
    "toast.count": "Count is now {{count}}",
  };
  if (dialog) {
    messages["command.dialog"] = `${title}: Open dialog`;
    messages["command.dialog.description"] = "Show the plugin's modal dialog";
    messages["dialog.title"] = title;
    messages["dialog.description"] =
      "A dialog this plugin owns. Escape closes it.";
    messages["dialog.name"] = "Name";
    messages["dialog.name.placeholder"] = "Type a name";
    messages["dialog.cancel"] = "Cancel";
    messages["dialog.save"] = "Save";
    messages["dialog.saved"] = "Saved {{name}}";
  }
  if (app) {
    messages["app.about"] = `About ${title}`;
  }
  return messages;
}

/** Build every file's content, keyed by its path relative to the plugin folder. */
export function buildPluginFiles(
  options: ScaffoldOptions,
): Record<string, string> {
  const id = options.id;
  const title = oneLine(options.title ?? titleFor(id));
  const description = oneLine(
    options.description ?? `${title} panel, command and setting.`,
  );
  const version = options.version ?? "0.1.0";
  const contract = options.contract ?? DEFAULT_CONTRACT;
  const dir = options.dir ?? "plugins";
  const schema = options.schema ?? detectSchema(dir, id);
  const icon = options.icon ? "icon" : "info";
  const requires = [
    'const format = require("./format");',
    options.dialog ? 'const dialog = require("./dialog");' : "",
  ]
    .filter(Boolean)
    .join("\n");
  const setup = options.dialog ? "  dialog(ctx);\n" : "";

  const files: Record<string, string> = {
    "plugin.toml": render("plugin.toml.tmpl", {
      schemaLine: schema === "" ? "" : `#:schema ${oneLine(schema)}\n`,
      id,
      title: tomlString(title),
      description: tomlString(description),
      version: tomlString(version),
      contract: tomlString(contract),
    }),
    "init.js": render("init.js.tmpl", {
      id,
      title,
      description: oneLine(description),
      slash: id,
      icon,
      requires,
      setup,
    }),
    "format.js": render("format.js.tmpl", { id, title }),
    "locales/en.json": `${JSON.stringify(localeMessages(id, title, options.app === true, options.dialog === true), null, 2)}\n`,
  };
  if (options.app) files["app.js"] = render("app.js.tmpl", { id, title });
  if (options.dialog)
    files["dialog.js"] = render("dialog.js.tmpl", { id, title, slash: id });
  if (options.module)
    files[`${options.module}.js`] = render("format.js.tmpl", { id, title });
  if (options.icon)
    files["icons/icon.svg"] =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="8" r="6"/></svg>\n`;
  return files;
}

/** Write a plugin folder. Existing files are skipped unless `force` is set. */
export function scaffold(options: ScaffoldOptions): ScaffoldResult {
  validate(options);
  const dir = resolve(options.dir ?? "plugins");
  const target = join(dir, options.id);
  const files = buildPluginFiles(options);
  const schema =
    options.schema ?? detectSchema(options.dir ?? "plugins", options.id);
  const contract = options.contract ?? DEFAULT_CONTRACT;
  const skipped: string[] = [];

  const existing = Object.keys(files).filter((name) =>
    existsSync(join(target, name)),
  );
  if (existing.length > 0 && !options.force) {
    throw new Error(
      `${target} already has ${existing.join(", ")}; nothing was written. Re-run with --force to replace those files.`,
    );
  }

  for (const [name, content] of Object.entries(files)) {
    const path = join(target, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  const repoRoot = resolve(dir, "..");
  return {
    target,
    files: Object.keys(files),
    contract,
    schema,
    repoMode:
      existsSync(join(repoRoot, "scripts", "dev-fast.ps1")) ||
      existsSync(join(repoRoot, "scripts", "dev-fast.sh")),
    skipped,
  };
}

function nextSteps(result: ScaffoldResult): string[] {
  const lines: string[] = [];
  if (result.repoMode) {
    lines.push("Inside the opencode checkout (packages/desktop/):");
    lines.push(
      "  pwsh scripts/dev-fast.ps1      # or scripts/dev-fast.sh (hot reload with --plugin-hot)",
    );
    lines.push(
      "  tsc --noEmit -p plugins/tsconfig.json   # allowJs + checkJs against plugins/opencode.d.ts",
      "  pwsh scripts/guardrails.sh             # guardrails over plugins/",
    );
  }
  lines.push("Standalone plugin folder:");
  lines.push(`  opencode-desktop --plugin-dir "${result.target}"`);
  lines.push(
    "  opencode-desktop --plugin-index   # list plugins, where they run and what they added",
  );
  lines.push("");
  lines.push(
    "The first run of an installed plugin asks to trust its files (SHA-256); editing them asks again.",
  );
  lines.push(
    "Saving a .js file reloads it in a development build or with --plugin-hot.",
  );
  if (result.schema === "") {
    lines.push("");
    lines.push(
      "No plugin.schema.json was found near the folder, so plugin.toml has no #:schema line.",
    );
  }
  return lines;
}

function printFiles(files: Record<string, string>, target: string): void {
  for (const [name, content] of Object.entries(files)) {
    process.stdout.write(`===== ${join(target, name)} =====\n${content}\n`);
  }
}

function main(): void {
  let parsed: Parsed;
  try {
    parsed = parse(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`error: ${(error as Error).message}\n\n${usage()}`);
    process.exit(1);
  }
  const options = parsed.options!;

  try {
    validate(options);
    if (parsed.print) {
      const files = buildPluginFiles(options);
      const target = join(resolve(options.dir ?? "plugins"), options.id);
      if (parsed.json) {
        process.stdout.write(
          `${JSON.stringify({ ok: true, target, contract: options.contract ?? DEFAULT_CONTRACT, files }, null, 2)}\n`,
        );
      } else {
        printFiles(files, target);
      }
      return;
    }

    const result = scaffold(options);
    if (parsed.json) {
      process.stdout.write(
        `${JSON.stringify({ ok: true, ...result, nextSteps: nextSteps(result) }, null, 2)}\n`,
      );
      return;
    }
    process.stdout.write(
      `Scaffolded ${options.title ?? titleFor(options.id)} in ${result.target}\n`,
    );
    for (const file of result.files) process.stdout.write(`  ${file}\n`);
    process.stdout.write(`\n${nextSteps(result).join("\n")}\n`);
  } catch (error) {
    process.stderr.write(`error: ${(error as Error).message}\n`);
    process.exit(1);
  }
}

if (import.meta.main) main();
