import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Puts the version from package.json into the header of the built examples page.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pagePath = resolve(root, "docs/examples/index.html");
const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { version: string };
const page = readFileSync(pagePath, "utf8");
const label = /ENGINE_WORKSPACE_v[\w.-]+/;

if (!label.test(page)) throw new Error("No version label found in docs/examples/index.html");
writeFileSync(pagePath, page.replace(label, `ENGINE_WORKSPACE_v${version}`));
