#!/usr/bin/env node
/* Builds public/assets/search-index.json from public technical pages.
 *   node scripts/build-search-index.mjs          write the index
 *   node scripts/build-search-index.mjs --check  exit 1 if the committed index is stale
 * Only paths under PUBLIC_PREFIXES are indexed; account, community, admin and
 * profile pages are never read, and pages marked noindex are skipped. */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const out = path.join(root, "assets/search-index.json");
export const PUBLIC_PREFIXES = ["knowledge/", "case-studies/", "blog/", "simulations/", "labs/", "videos/", "technology/"];
const SECTION = { knowledge: "Knowledge", "case-studies": "Case study", blog: "Article", simulations: "Simulator", labs: "Lab", videos: "Video", technology: "Technology hub" };

const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—");
const strip = (s) => decode(s.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function files(dir) {
  return readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".html") ? [p] : []; });
}

export function urlPath(rel) {
  let p = "/" + rel.replace(/\\/g, "/");
  if (p.endsWith("/index.html")) p = p.slice(0, -"index.html".length);
  else p = p.replace(/\.html$/, "/");
  return p;
}

export function build() {
  const docs = [];
  for (const prefix of PUBLIC_PREFIXES) {
    const dir = path.join(root, prefix);
    if (!existsSync(dir)) continue;
    for (const file of files(dir)) {
      const html = readFileSync(file, "utf8");
      if (/<meta[^>]+name="robots"[^>]+noindex/i.test(html)) continue;
      const rel = path.relative(root, file);
      const title = strip((/<title>([\s\S]*?)<\/title>/i.exec(html) || [, ""])[1]).replace(/\s*\|\s*InstMates\s*$/i, "");
      const description = strip((/<meta\s+name="description"\s+content="([^"]*)"/i.exec(html) || [, ""])[1]);
      const main = (/<main[\s\S]*?<\/main>/i.exec(html) || [html])[0];
      const headings = [...main.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => strip(m[1])).filter(Boolean).join(" · ");
      const text = strip(main).slice(0, 1800);
      if (!title) continue;
      docs.push({ path: urlPath(rel), title, description: description.slice(0, 200), section: SECTION[prefix.split("/")[0]], headings: headings.slice(0, 600), text });
    }
  }
  docs.sort((a, b) => a.path.localeCompare(b.path));
  return { version: 1, docs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const json = JSON.stringify(build()) + "\n";
  if (process.argv.includes("--check")) {
    const current = existsSync(out) ? readFileSync(out, "utf8") : "";
    if (current !== json) { console.error("search-index.json is stale: run node scripts/build-search-index.mjs"); process.exit(1); }
    console.log("search index up to date");
  } else {
    writeFileSync(out, json);
    console.log(`wrote ${JSON.parse(json).docs.length} documents to ${path.relative(process.cwd(), out)}`);
  }
}
