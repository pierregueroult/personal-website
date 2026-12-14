// Tells the IndexNow search engines (Bing, Yandex, Seznam, Naver...) which pages changed, so they
// recrawl them now instead of on their next pass. Run after a deploy: `bun run indexnow`.
// It reads the live sitemap and submits the pages whose lastmod moved since the last run, kept in
// client/tools/.indexnow-state.json (git-ignored); the first run submits every page.
//   bun run indexnow --dry-run   list what would be sent, send nothing
//   bun run indexnow <url>...    send these pages, changed or not
// https://www.indexnow.org/documentation
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const ORIGIN = "https://pierre.engineering";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const STATE = new URL("./.indexnow-state.json", import.meta.url);
const PUBLIC = new URL("../public/", import.meta.url);

/** The key is the name and content of the one 32-hex-character .txt file in client/public. */
function readKey(): string {
  const files = readdirSync(PUBLIC).filter((file) => /^[0-9a-f]{32}\.txt$/.test(file));
  if (files.length !== 1) throw new Error(`expected one IndexNow key file in client/public, found ${files.length}`);
  return files[0].slice(0, -".txt".length);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

const onSite = (url: string): boolean => url.startsWith(`${ORIGIN}/`);
const locs = (xml: string): string[] => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

/** Every page of the live sitemap with its lastmod. */
async function sitemap(): Promise<Map<string, string>> {
  const pages = new Map<string, string>();
  // only this site's own addresses are fetched or sent, whatever the sitemap holds
  for (const child of locs(await fetchText(`${ORIGIN}/sitemap-index.xml`)).filter(onSite)) {
    const xml = await fetchText(child);
    for (const entry of xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)) {
      if (onSite(entry[1])) pages.set(entry[1], entry[2] ?? "");
    }
  }
  return pages;
}

function readState(): Record<string, string> {
  return existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
}

async function submit(key: string, urls: string[]): Promise<void> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(ORIGIN).host, key, keyLocation: `${ORIGIN}/${key}.txt`, urlList: urls }),
  });
  // 200: received; 202: received, the key is still being checked (usual on the first run)
  if (response.status !== 200 && response.status !== 202) {
    throw new Error(`IndexNow answered ${response.status} ${await response.text()}`.trim());
  }
  console.info(`IndexNow answered ${response.status} for ${urls.length} page(s)`);
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const asked = args.filter((arg) => !arg.startsWith("--"));
const outside = asked.filter((url) => !onSite(url));
if (outside.length > 0) throw new Error(`not on ${ORIGIN}: ${outside.join(", ")}`);

const key = readKey();
const keyFile = await fetch(`${ORIGIN}/${key}.txt`);
if (!keyFile.ok || (await keyFile.text()).trim() !== key) {
  throw new Error(`${ORIGIN}/${key}.txt does not serve the key (${keyFile.status}): deploy the site first`);
}

const pages = await sitemap();
const state = readState();
const urls = asked.length > 0 ? asked : [...pages].filter(([url, lastmod]) => state[url] !== lastmod).map(([url]) => url);

if (urls.length === 0) {
  console.info("Nothing changed since the last run.");
} else if (dryRun) {
  console.info(urls.join("\n"));
} else {
  await submit(key, urls);
  for (const url of urls) if (pages.has(url)) state[url] = pages.get(url) ?? "";
  writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`);
}
