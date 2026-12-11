// Turns the <main> of a built page into Markdown, for agents that ask for text/markdown.
// The pages are our own Astro output, so a small tokenizer is enough: no HTML parser needed.

interface Element {
  tag: string;
  attrs: Map<string, string>;
  children: Node[];
}
type Node = Element | string;

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Never text for a reader: drawings, scripts and controls that only work in a browser. */
const SKIP = new Set(["script", "style", "svg", "canvas", "template", "noscript", "button", "form", "input", "select", "textarea", "dialog"]);
const BLOCK = new Set([
  "address", "article", "aside", "blockquote", "dd", "details", "div", "dl", "dt", "fieldset", "figcaption", "figure",
  "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "nav", "ol", "p", "pre", "section",
  "summary", "table", "ul",
]);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", hellip: "…", mdash: "-", ndash: "-" };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function parseAttrs(source: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const match of source.matchAll(/([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    attrs.set(match[1].toLowerCase(), decode(match[2] ?? match[3] ?? match[4] ?? ""));
  }
  return attrs;
}

function parse(html: string): Element {
  const root: Element = { tag: "#root", attrs: new Map(), children: [] };
  const stack: Element[] = [root];
  const token = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|</g;
  for (const match of html.matchAll(token)) {
    const top = stack[stack.length - 1];
    if (match[4] !== undefined || match[0] === "<") {
      top.children.push(decode(match[4] ?? "<"));
      continue;
    }
    if (match[2] === undefined) continue; // comment
    const tag = match[2].toLowerCase();
    if (match[1] === "/") {
      const at = stack.map((element) => element.tag).lastIndexOf(tag);
      if (at > 0) stack.length = at;
      continue;
    }
    const rawAttrs = match[3] ?? "";
    const element: Element = { tag, attrs: parseAttrs(rawAttrs.replace(/\/\s*$/, "")), children: [] };
    top.children.push(element);
    if (!VOID.has(tag) && !/\/\s*$/.test(rawAttrs)) stack.push(element);
  }
  return root;
}

function find(node: Element, test: (element: Element) => boolean): Element | undefined {
  for (const child of node.children) {
    if (typeof child === "string") continue;
    if (test(child)) return child;
    const found = find(child, test);
    if (found) return found;
  }
  return undefined;
}

/** A drawing that describes itself, <svg role="img" aria-label="...">, reads as its label. */
function figureLabel(element: Element): string | undefined {
  return element.tag === "svg" && element.attrs.get("role") === "img" ? element.attrs.get("aria-label") : undefined;
}

function hidden(element: Element): boolean {
  if (figureLabel(element) && element.attrs.get("aria-hidden") !== "true") return false;
  const classes = (element.attrs.get("class") ?? "").split(/\s+/);
  return (
    SKIP.has(element.tag) ||
    element.attrs.get("aria-hidden") === "true" ||
    element.attrs.has("hidden") ||
    element.attrs.get("data-md") === "skip" ||
    classes.includes("print-only") ||
    classes.includes("skip")
  );
}

function isBlock(node: Node): boolean {
  return typeof node !== "string" && (BLOCK.has(node.tag) || hasBlockChild(node));
}

function hasBlockChild(element: Element): boolean {
  return element.children.some((child) => typeof child !== "string" && !hidden(child) && isBlock(child));
}

class Renderer {
  constructor(private readonly origin: URL) {}

  private href(raw: string): string | undefined {
    if (!raw || raw === "#") return undefined;
    if (raw.startsWith("mailto:")) return raw;
    try {
      return new URL(raw, this.origin).href;
    } catch {
      return undefined;
    }
  }

  inline(node: Node): string {
    if (typeof node === "string") return node.replace(/\s+/g, " ");
    if (hidden(node)) return "";
    const text = (): string => this.inlineAll(node.children);
    switch (node.tag) {
      case "br":
        return "\n";
      case "svg":
        return `_(figure: ${figureLabel(node) ?? ""})_`;
      case "strong":
      case "b":
        return wrap(text(), "**");
      case "em":
      case "i":
        return wrap(text(), "_");
      case "code":
      case "kbd":
        return wrap(text().trim(), "`");
      case "img": {
        const alt = node.attrs.get("alt");
        const src = this.href(node.attrs.get("src") ?? "");
        return alt && src ? `![${alt}](${src})` : "";
      }
      case "a": {
        const label = text().trim();
        const target = this.href(node.attrs.get("href") ?? "");
        return label && target ? `[${label}](${target})` : label;
      }
      default:
        return text();
    }
  }

  /** Renders children as a list of Markdown blocks; loose inline runs become paragraphs. */
  blocks(nodes: Node[]): string[] {
    const out: string[] = [];
    let run = "";
    const flush = (): void => {
      const paragraph = tidy(run);
      if (paragraph) out.push(paragraph);
      run = "";
    };
    for (const node of nodes) {
      if (typeof node !== "string" && hidden(node)) continue;
      if (isBlock(node)) {
        flush();
        out.push(...this.block(node as Element));
      } else {
        run = join(run, this.inline(node), typeof node !== "string");
      }
    }
    flush();
    return out;
  }

  block(element: Element): string[] {
    const heading = /^h([1-6])$/.exec(element.tag);
    if (heading) {
      const text = tidy(this.inlineAll(element.children));
      return text ? [`${"#".repeat(Number(heading[1]))} ${text}`] : [];
    }
    switch (element.tag) {
      case "p":
      case "dt":
      case "summary":
      case "figcaption":
        return hasBlockChild(element) ? this.blocks(element.children) : nonEmpty(tidy(this.inlineAll(element.children)));
      case "hr":
        return ["---"];
      case "pre":
        return [`\`\`\`\n${textOf(element).replace(/\n$/, "")}\n\`\`\``];
      case "blockquote":
        return nonEmpty(this.blocks(element.children).join("\n\n").replace(/^/gm, "> ").replace(/^> $/gm, ">"));
      case "ul":
      case "ol":
        return nonEmpty(this.list(element));
      case "dl":
        return nonEmpty(this.definitions(element));
      case "table":
        return nonEmpty(this.table(element));
      default:
        return this.blocks(element.children);
    }
  }

  private inlineAll(nodes: Node[]): string {
    let out = "";
    let afterElement = false;
    for (const node of nodes) {
      out = join(out, this.inline(node), afterElement || typeof node !== "string");
      afterElement = typeof node !== "string";
    }
    return out;
  }

  private list(element: Element): string {
    const ordered = element.tag === "ol";
    const items = element.children.filter((child): child is Element => typeof child !== "string" && child.tag === "li" && !hidden(child));
    return items
      .map((item, index) => {
        const marker = ordered ? `${index + 1}.` : "-";
        const body = this.blocks(item.children).join("\n\n");
        const indent = " ".repeat(marker.length + 1);
        return body ? `${marker} ${body.replace(/\n/g, `\n${indent}`).replace(new RegExp(`\\n${indent}\\n`, "g"), "\n\n")}` : "";
      })
      .filter(Boolean)
      .join("\n");
  }

  private definitions(element: Element): string {
    const lines: string[] = [];
    const walk = (nodes: Node[]): void => {
      let term = "";
      for (const node of nodes) {
        if (typeof node === "string" || hidden(node)) continue;
        if (node.tag === "dt") term = tidy(this.inlineAll(node.children));
        else if (node.tag === "dd") {
          const value = this.blocks(node.children).join(" ");
          if (value) lines.push(term ? `- **${term}**: ${value}` : `- ${value}`);
        } else walk(node.children); // <div> groups around dt and dd
      }
    };
    walk(element.children);
    return lines.join("\n");
  }

  private table(element: Element): string {
    const rows: string[][] = [];
    const walk = (nodes: Node[]): void => {
      for (const node of nodes) {
        if (typeof node === "string" || hidden(node)) continue;
        if (node.tag === "tr") {
          rows.push(
            node.children
              .filter((cell): cell is Element => typeof cell !== "string" && (cell.tag === "td" || cell.tag === "th"))
              .map((cell) => tidy(this.inlineAll(cell.children)).replace(/\|/g, "\\|").replace(/\n/g, " ")),
          );
        } else walk(node.children);
      }
    };
    walk(element.children);
    if (rows.length === 0) return "";
    const width = Math.max(...rows.map((row) => row.length));
    const line = (row: string[]): string => `| ${Array.from({ length: width }, (_, i) => row[i] ?? "").join(" | ")} |`;
    return [line(rows[0]), `|${" --- |".repeat(width)}`, ...rows.slice(1).map(line)].join("\n");
  }
}

/**
 * Appends an inline piece. Two pieces where one is an element, laid out side by side by CSS
 * with no space in the HTML, are still two words; punctuation stays glued to what it follows.
 */
function join(text: string, piece: string, elementEdge: boolean): string {
  if (!text || !piece) return text + piece;
  const glued = /\s$/.test(text) || /^\s/.test(piece) || /^[.,;:!?)\]%]/.test(piece);
  return elementEdge && !glued ? `${text} ${piece}` : text + piece;
}

function textOf(node: Node): string {
  return typeof node === "string" ? node : node.children.map(textOf).join("");
}

function wrap(text: string, mark: string): string {
  const trimmed = text.trim();
  return trimmed ? `${mark}${trimmed}${mark}` : "";
}

function tidy(text: string): string {
  return text.replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
}

function nonEmpty(text: string | string[]): string[] {
  return (Array.isArray(text) ? text : [text]).filter((block) => block.trim() !== "");
}

export interface PageMarkdown {
  markdown: string;
  canonical?: string;
}

/**
 * The Markdown of a built page: its <main>, links made absolute against the canonical URL
 * (or `site` when the page has none, like the 404), and a footer pointing to the whole site.
 * Undefined for a document without a <main>.
 */
export function htmlToMarkdown(html: string, site: URL): PageMarkdown | undefined {
  const root = parse(html);
  const canonical = find(root, (el) => el.tag === "link" && el.attrs.get("rel") === "canonical")?.attrs.get("href");
  const title = find(root, (el) => el.tag === "title");
  // Only pages built on the site layout: a bare template, like the OG card, has no <main>.
  const main = find(root, (el) => el.tag === "main");
  if (!main) return undefined;
  const renderer = new Renderer(new URL(canonical ?? site.href));

  const blocks = renderer.blocks(main.children);
  if (!blocks.some((block) => block.startsWith("# ")) && title) {
    blocks.unshift(`# ${tidy(textOf(title))}`);
  }
  const more = [
    canonical ? `This page in HTML: ${canonical}` : undefined,
    `Every page: ${new URL("/sitemap-index.xml", site).href}. A summary for agents: ${new URL("/llms.txt", site).href}.`,
  ].filter(Boolean);
  blocks.push("---", more.join("\n"));
  return { markdown: `${blocks.join("\n\n")}\n`, canonical };
}
