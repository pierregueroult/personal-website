import { describe, expect, test } from "bun:test";
import { htmlToMarkdown } from "../src/lib/html-to-markdown";

const site = new URL("https://pierre.engineering");
const page = (main: string, head = '<link rel="canonical" href="https://pierre.engineering/about">'): string =>
  `<!DOCTYPE html><html><head><title>About. Noé</title>${head}</head><body><nav>menu</nav><main id="main">${main}</main></body></html>`;
const body = (html: string): string => htmlToMarkdown(html, site)?.markdown.split("\n\n---\n\n")[0] ?? "";

describe("htmlToMarkdown", () => {
  test("keeps only <main>, with headings, paragraphs and inline marks", () => {
    expect(body(page("<h1>Noé</h1><p>Builds <strong>queues</strong> and <em>ledgers</em>, in <code>Rust</code>.</p>"))).toBe(
      "# Noé\n\nBuilds **queues** and _ledgers_, in `Rust`.",
    );
  });

  test("drops what only a browser can use", () => {
    const html = page('<h1>A</h1><svg aria-hidden="true"><text>x</text></svg><button>Print</button><p aria-hidden="true">deco</p><p class="print-only">paper</p><div data-md="skip">clock</div><script>1</script><p>kept</p>');
    expect(body(html)).toBe("# A\n\nkept");
  });

  test("makes links absolute and drops placeholder ones", () => {
    expect(body(page('<h1>A</h1><p><a href="/work/f0rge">f0rge</a>, <a href="#">GitHub</a>, <a href="mailto:a@b.c">mail</a>.</p>'))).toBe(
      "# A\n\n[f0rge](https://pierre.engineering/work/f0rge), GitHub, [mail](mailto:a@b.c).",
    );
  });

  test("renders lists, definitions and tables", () => {
    const html = page('<h1>A</h1><ol><li>one<ul><li>nested</li></ul></li><li>two</li></ol><dl><div><dt>role</dt><dd>Backend</dd></div></dl><table><tr><th>k</th><th>v</th></tr><tr><td>a|b</td><td>1</td></tr></table>');
    expect(body(html)).toBe("# A\n\n1. one\n\n   - nested\n2. two\n\n- **role**: Backend\n\n| k | v |\n| --- | --- |\n| a\\|b | 1 |");
  });

  test("keeps words apart when only CSS separated them", () => {
    expect(body(page("<h2><span>01</span>About</h2><p><strong>Camille</strong>Staff engineer</p>"))).toBe(
      "# About. Noé\n\n## 01 About\n\n**Camille** Staff engineer",
    );
  });

  test("reads a labelled drawing as its label and decodes entities", () => {
    expect(body(page('<h1>A &amp; B</h1><svg role="img" aria-label="Exploded view"><g/></svg>'))).toBe(
      "# A & B\n\n_(figure: Exploded view)_",
    );
  });

  test("points to the whole site, and to the HTML page when it has one", () => {
    const withCanonical = htmlToMarkdown(page("<h1>A</h1>"), site)?.markdown ?? "";
    expect(withCanonical).toContain("This page in HTML: https://pierre.engineering/about");
    const lost = htmlToMarkdown(page("<h1>Not found</h1>", ""), site)?.markdown ?? "";
    expect(lost).not.toContain("This page in HTML");
    expect(lost).toContain("https://pierre.engineering/sitemap-index.xml");
  });

  test("skips a document without <main>", () => {
    expect(htmlToMarkdown("<html><body><p>card</p></body></html>", site)).toBeUndefined();
  });
});
