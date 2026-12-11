import { describe, expect, test } from "bun:test";
import { corpusOf, mayMatch, parseCss, placeCsp, purgeCss, serializeCss, shortPolicy, splitPrint, takeStyles } from "../src/lib/page-weight";

const CSS = `@font-face{font-family:Geist;src:url(/a.woff2)}:root{--pen:#f6cf57}.a,.b{color:red}`
  + `@media (width>=900px){.a{gap:1px}.c{gap:2px}}@keyframes spin{to{rotate:1turn}}@keyframes gone{to{opacity:0}}`
  + `.c{animation:spin 1s}.d{animation:gone 1s}.e:not(.absent)::before{content:"{.x}"}@media print{.a{color:#000}}`
  + `@page{size:A4;@top-left{content:"x"}}`;

describe("parseCss", () => {
  test("gives the same text back", () => {
    expect(serializeCss(parseCss(CSS))).toBe(CSS);
  });
});

describe("purgeCss", () => {
  const corpus = corpusOf(['<p class="a e">', 'el.className=`status--${level}`']);

  test("keeps what the page uses and drops the rest, keyframes included", () => {
    const out = purgeCss(CSS, corpus);
    expect(out).toContain(".a{color:red}");
    expect(out).not.toContain(".b");
    expect(out).toContain("@media (width>=900px){.a{gap:1px}}");
    expect(out).not.toContain("@keyframes spin");
    expect(out).not.toContain("gone");
    expect(out).toContain("@font-face");
    expect(out).toContain(":root{--pen:#f6cf57}");
  });

  test("keeps a keyframes block while a kept rule animates with it", () => {
    const out = purgeCss(CSS, corpusOf(['<p class="c">']));
    expect(out).toContain("@keyframes spin");
    expect(out).not.toContain("@keyframes gone");
  });

  test("does not require what sits in :not(), strings or brackets", () => {
    expect(mayMatch('.e:not(.absent)::before', corpus)).toBe(true);
    expect(mayMatch('[data-x=".absent"] .e', corpus)).toBe(true);
    expect(mayMatch(".absent .e", corpus)).toBe(false);
    expect(mayMatch("#absent", corpus)).toBe(false);
  });

  test("keeps a class a script completes at run time", () => {
    expect(mayMatch(".status--good", corpus)).toBe(true);
  });
});

describe("splitPrint", () => {
  test("moves @media print and @page out, the rest in order", () => {
    const { screen, print } = splitPrint(CSS);
    expect(print).toBe('.a{color:#000}@page{size:A4;@top-left{content:"x"}}');
    expect(screen).not.toContain("print");
    expect(screen.startsWith("@font-face")).toBe(true);
  });
});

describe("shortPolicy", () => {
  test("drops hashes and the directives their fallback already covers", () => {
    const policy = "default-src 'self';img-src 'self' data:;font-src 'self';script-src 'self' 'sha256-abc=';"
      + "style-src 'self';style-src-elem 'self' 'sha256-def=';style-src-attr 'unsafe-inline'";
    expect(shortPolicy(policy)).toBe("default-src 'self';img-src 'self' data:;style-src-attr 'unsafe-inline'");
  });

  test("keeps a directive that differs from its fallback", () => {
    expect(shortPolicy("default-src 'none';style-src 'self';style-src-elem 'self'")).toBe("default-src 'none';style-src 'self'");
  });
});

describe("placeCsp", () => {
  const page = (body: string) =>
    `<head><style>a{}</style><meta http-equiv="content-security-policy" content="default-src 'self';script-src 'self' 'sha256-a='"><script>x()</script></head><body>${body}</body>`;

  test("puts the policy last in <head>, after the inline elements it would refuse", () => {
    const out = placeCsp(page('<script type="module" src="/a.js"></script><script type="application/ld+json">{}</script>'), "a.html");
    expect(out).toContain(`<script>x()</script><meta http-equiv="content-security-policy" content="default-src 'self'"></head>`);
    expect(out.match(/content-security-policy/g)?.length).toBe(1);
  });

  test("refuses a body with an inline script or style", () => {
    expect(() => placeCsp(page("<script>y()</script>"), "a.html")).toThrow(/inline/);
    expect(() => placeCsp(page("<svg><style>p{}</style></svg>"), "a.html")).toThrow(/inline/);
  });
});

describe("takeStyles", () => {
  test("joins the head's <style> elements, in order, where the last one was", () => {
    const { css, html } = takeStyles('<head><style>a{}</style><link rel="preload"><style>b{}</style></head><body><p></p></body>');
    expect(css).toBe("a{}b{}");
    expect(html).toBe('<head><link rel="preload"><!--page-weight:style--></head><body><p></p></body>');
  });
});
