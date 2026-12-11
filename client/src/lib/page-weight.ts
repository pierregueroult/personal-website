// Post-build passes that cut every page's HTML down to what that page uses (astro.config.mjs,
// pageWeight). The site inlines its CSS so the first paint needs no other request, which makes
// each byte of CSS a byte of every page: the budget is in AGENTS.md, "First TCP window".
//
// - purgeCss drops the rules whose classes or ids appear neither in the page nor in the scripts
//   it loads, and the keyframes nothing animates with any more;
// - splitPrint moves @media print and @page out, to a stylesheet fetched with media="print";
// - placeCsp puts the policy last in <head>, without hashes (see its comment).

/** A style rule, an at-rule holding rules (@media, @supports), or any other block kept whole. */
export type CssNode =
  | { kind: "rule"; selector: string; body: string }
  | { kind: "group"; prelude: string; children: CssNode[] }
  | { kind: "block"; prelude: string; body: string }
  | { kind: "statement"; text: string };

const GROUPS = /^@(media|supports|container|layer|document)\b/;

/** Index of the character after the block that opens at `open` (a "{"), strings and comments skipped. */
function blockEnd(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    const c = css[i];
    if (c === '"' || c === "'") i = stringEnd(css, i);
    else if (c === "/" && css[i + 1] === "*") i = css.indexOf("*/", i + 2) + 1 || css.length;
    else if (c === "{") depth += 1;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  throw new Error(`page-weight: unbalanced CSS block at ${open}`);
}

function stringEnd(css: string, quote: number): number {
  for (let i = quote + 1; i < css.length; i += 1) {
    if (css[i] === "\\") i += 1;
    else if (css[i] === css[quote]) return i;
  }
  return css.length;
}

/** Parses minified CSS into top-level nodes; serialize() gives the same text back. */
export function parseCss(css: string): CssNode[] {
  const nodes: CssNode[] = [];
  let i = 0;
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i] ?? "")) i += 1;
    if (i >= css.length) break;
    if (css.startsWith("/*", i)) { i = css.indexOf("*/", i + 2) + 2 || css.length; continue; }
    let j = i;
    let paren = 0;
    while (j < css.length) {
      const c = css[j];
      if (c === '"' || c === "'") j = stringEnd(css, j);
      else if (c === "(" || c === "[") paren += 1;
      else if (c === ")" || c === "]") paren -= 1;
      else if (paren === 0 && (c === "{" || c === ";")) break;
      j += 1;
    }
    const prelude = css.slice(i, j).trim();
    if (j >= css.length || css[j] === ";") {
      if (prelude) nodes.push({ kind: "statement", text: `${prelude};` });
      i = j + 1;
      continue;
    }
    const end = blockEnd(css, j);
    const inner = css.slice(j + 1, end - 1);
    if (GROUPS.test(prelude)) nodes.push({ kind: "group", prelude, children: parseCss(inner) });
    else if (prelude.startsWith("@")) nodes.push({ kind: "block", prelude, body: inner });
    else nodes.push({ kind: "rule", selector: prelude, body: inner });
    i = end;
  }
  return nodes;
}

export function serializeCss(nodes: CssNode[]): string {
  return nodes.map((node) => {
    switch (node.kind) {
      case "rule": return `${node.selector}{${node.body}}`;
      case "group": return `${node.prelude}{${serializeCss(node.children)}}`;
      case "block": return `${node.prelude}{${node.body}}`;
      case "statement": return node.text;
    }
  }).join("");
}

/** Splits a selector list on its top-level commas. */
export function splitSelectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    if (c === '"' || c === "'") i = stringEnd(list, i);
    else if (c === "(" || c === "[") depth += 1;
    else if (c === ")" || c === "]") depth -= 1;
    else if (c === "," && depth === 0) { parts.push(list.slice(start, i)); start = i + 1; }
  }
  parts.push(list.slice(start));
  return parts.map((part) => part.trim());
}

/** The words a page can put in a class or an id: its HTML without its CSS, and its scripts. */
export interface Corpus {
  words: Set<string>;
  /** Class name starts a script completes at run time: "status--" for `status--${level}`. */
  prefixes: string[];
}

export function corpusOf(texts: string[]): Corpus {
  const words = new Set<string>();
  const prefixes = new Set<string>();
  for (const text of texts) {
    for (const word of text.match(/[A-Za-z0-9_-]+/g) ?? []) words.add(word);
    for (const match of text.matchAll(/([A-Za-z][A-Za-z0-9_-]*[-_])\$\{/g)) if (match[1]) prefixes.add(match[1]);
  }
  return { words, prefixes: [...prefixes] };
}

const has = (corpus: Corpus, word: string): boolean =>
  corpus.words.has(word) || corpus.prefixes.some((prefix) => word.startsWith(prefix));

/** Removes the contents of functional pseudo-classes and attribute selectors, then of strings. */
function required(selector: string): string {
  let out = "";
  let depth = 0;
  for (let i = 0; i < selector.length; i += 1) {
    const c = selector[i];
    if (c === '"' || c === "'") { i = stringEnd(selector, i); continue; }
    if (c === "(" || c === "[") { depth += 1; continue; }
    if (c === ")" || c === "]") { depth -= 1; continue; }
    if (depth === 0) out += c;
  }
  return out;
}

/**
 * Whether a selector may match on the page: each class and id it requires appears in the corpus.
 * What sits inside :not(), :is(), :has() or [...] is not required, so it never removes a rule;
 * an escaped character keeps the selector, the check does not read escapes.
 */
export function mayMatch(selector: string, corpus: Corpus): boolean {
  if (selector.includes("\\")) return true;
  const plain = required(selector);
  for (const match of plain.matchAll(/[.#]([A-Za-z_-][A-Za-z0-9_-]*)/g)) {
    if (match[1] && !has(corpus, match[1])) return false;
  }
  return true;
}

function purgeNodes(nodes: CssNode[], corpus: Corpus): CssNode[] {
  const kept: CssNode[] = [];
  for (const node of nodes) {
    if (node.kind === "rule") {
      const selectors = splitSelectors(node.selector).filter((selector) => mayMatch(selector, corpus));
      if (selectors.length) kept.push({ ...node, selector: selectors.join(",") });
    } else if (node.kind === "group") {
      const children = purgeNodes(node.children, corpus);
      if (children.length) kept.push({ ...node, children });
    } else {
      kept.push(node);
    }
  }
  return kept;
}

const isKeyframes = (node: CssNode): node is Extract<CssNode, { kind: "block" }> =>
  node.kind === "block" && /^@(-webkit-)?keyframes\s/.test(node.prelude);

function dropKeyframes(nodes: CssNode[], used: (name: string) => boolean): CssNode[] {
  return nodes.flatMap((node): CssNode[] => {
    if (isKeyframes(node)) return used(node.prelude.replace(/^@(-webkit-)?keyframes\s+/, "").trim()) ? [node] : [];
    if (node.kind === "group") {
      const children = dropKeyframes(node.children, used);
      return children.length ? [{ ...node, children }] : [];
    }
    return [node];
  });
}

/** The page's CSS without the rules it cannot use; @font-face, @page and the like are kept. */
export function purgeCss(css: string, corpus: Corpus): string {
  const purged = purgeNodes(parseCss(css), corpus);
  // A keyframes block stays while a kept declaration names it.
  const withoutKeyframes = serializeCss(dropKeyframes(purged, () => false));
  const words = new Set(withoutKeyframes.match(/[A-Za-z0-9_-]+/g) ?? []);
  return serializeCss(dropKeyframes(purged, (name) => words.has(name)));
}

const PRINT_ONLY = /^@media\s+print\s*$/i;

/** Separates what only applies on paper (@media print, @page) from the rest, order kept in each. */
export function splitPrint(css: string): { screen: string; print: string } {
  const screen: CssNode[] = [];
  const print: CssNode[] = [];
  for (const node of parseCss(css)) {
    if (node.kind === "group" && PRINT_ONLY.test(node.prelude)) print.push(...node.children);
    else if (node.kind === "block" && /^@page\b/.test(node.prelude)) print.push(node);
    else screen.push(node);
  }
  return { screen: serializeCss(screen), print: serializeCss(print) };
}

// Where each fetch directive falls back to when it is missing (CSP Level 3).
const FALLBACK: Record<string, string> = {
  "script-src-elem": "script-src", "script-src-attr": "script-src", "script-src": "default-src",
  "style-src-elem": "style-src", "style-src-attr": "style-src", "style-src": "default-src",
  "worker-src": "child-src", "frame-src": "child-src", "child-src": "default-src",
  "connect-src": "default-src", "font-src": "default-src", "img-src": "default-src",
  "manifest-src": "default-src", "media-src": "default-src", "object-src": "default-src",
};

/**
 * The policy without hashes, and without the directives that say what their fallback already
 * says ("font-src 'self'" under "default-src 'self'"): the same rules, fewer bytes.
 */
export function shortPolicy(policy: string): string {
  const directives = policy.split(";").map((part) => part.replace(/'sha(256|384|512)-[^']*'/g, "").trim().replace(/\s+/g, " ")).filter(Boolean);
  const values = new Map(directives.map((directive) => {
    const [name = "", ...sources] = directive.split(" ");
    return [name, sources.join(" ")] as const;
  }));
  const effective = (name: string | undefined): string | undefined => {
    if (!name) return undefined;
    return values.get(name) ?? effective(FALLBACK[name]);
  };
  return [...values].filter(([name, value]) => !(name in FALLBACK) || effective(FALLBACK[name]) !== value)
    .map(([name, value]) => `${name} ${value}`).join(";");
}

const CSP_META = /<meta http-equiv="content-security-policy" content="([^"]*)">/i;
// An inline element the policy would have to allow: a <style>, or a <script> without src that
// the browser runs (a JSON-LD block is data, not run).
const INLINE = /<style[\s>]|<script(?![^>]*\ssrc=)(?![^>]*\stype="application\/(?:ld\+)?json")[^>]*>/i;

/**
 * Moves the CSP <meta> to the end of <head>, without hashes. A policy given in a <meta> covers
 * what comes after it, so the head's own inline style and script, written at build time, run as
 * before, and anything inline in the body, or added to the page later, is refused as before.
 * The hashes did not protect anything more: they matched only the head's own elements. Throws
 * when the body holds an inline element, which the policy would now refuse.
 */
export function placeCsp(html: string, page: string): string {
  const meta = html.match(CSP_META);
  if (!meta?.[1]) throw new Error(`page-weight: ${page} has no CSP <meta>`);
  const withoutMeta = html.replace(CSP_META, "");
  const headEnd = withoutMeta.indexOf("</head>");
  if (headEnd < 0) throw new Error(`page-weight: ${page} has no </head>`);
  const body = withoutMeta.slice(headEnd);
  const inline = body.match(INLINE);
  if (inline) throw new Error(`page-weight: ${page} has an inline ${inline[0]} in its body, the CSP would refuse it`);
  const policy = shortPolicy(meta[1]);
  return `${withoutMeta.slice(0, headEnd)}<meta http-equiv="content-security-policy" content="${policy}">${body}`;
}

const STYLE = /<style>([\s\S]*?)<\/style>/g;

/** The CSS of every <style> of the head, in order, and the head with one placeholder for it. */
export function takeStyles(html: string): { css: string; html: string } {
  const headEnd = html.indexOf("</head>");
  const head = html.slice(0, headEnd);
  const blocks = [...head.matchAll(STYLE)];
  if (!blocks.length) return { css: "", html };
  const css = blocks.map((block) => block[1]).join("");
  const last = blocks.at(-1);
  let out = "";
  let from = 0;
  for (const block of blocks) {
    const at = block.index ?? 0;
    out += head.slice(from, at) + (block === last ? "<!--page-weight:style-->" : "");
    from = at + block[0].length;
  }
  return { css, html: out + head.slice(from) + html.slice(headEnd) };
}
