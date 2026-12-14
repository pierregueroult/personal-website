// The résumé PDFs: their body, built from src/data/resume.ts, and the fingerprint that tells
// tests/cv.test.ts whether the committed PDFs still match the data and the template.
import { createHash } from "node:crypto";
import { EMAIL, LINKS } from "../data/site";
import { RESUME, formatMonth, t, type Lang, type Text } from "../data/resume";
import { UPDATED } from "../data/updated";

/** The files that shape the PDFs, relative to client/: a change in any of them calls for `bun run cv`. */
export const CV_FILES: readonly string[] = ["brand/cv.html", "brand/cv.css", "tools/cv.ts", "src/lib/cv-source.ts"];

export const cvPath = (lang: Lang): string => `public/cv/pierre-gueroult-cv-${lang}.pdf`;

export const CV_TITLE: Readonly<Record<Lang, string>> = { en: "Pierre Guéroult, résumé", fr: "Pierre Guéroult, CV" };

const HEADINGS: Readonly<Record<string, Text>> = {
  profile: { en: "Profile", fr: "Profil" },
  experience: { en: "Experience", fr: "Expérience" },
  education: { en: "Education", fr: "Formation" },
  skills: { en: "Skills", fr: "Compétences" },
  languages: { en: "Languages", fr: "Langues" },
  certification: { en: "Certification", fr: "Certification" },
  interests: { en: "Interests", fr: "Centres d'intérêt" },
  stack: { en: "Stack", fr: "Technologies" },
  live: { en: "live version", fr: "version en ligne" },
};

const escape = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Escapes a résumé text, then lets its two allowed tags through: <a href="https://..."> and <strong>. */
const markup = (text: string): string =>
  escape(text)
    .replace(/&lt;a href=&quot;(https:\/\/[^&]*)&quot;&gt;/g, '<a href="$1">')
    .replace(/&lt;(\/?)(a|strong)&gt;/g, "<$1$2>");

const span = (start: string, end: string, lang: Lang): string => `${formatMonth(start, lang)} - ${formatMonth(end, lang)}`;

/** ": " in English, a no-break space before it in French. */
const colon = (lang: Lang): string => (lang === "fr" ? "\u00a0: " : ": ");

const host = (url: string): string => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

function section(key: string, lang: Lang, body: string): string {
  return `<section><h2>${escape(t(HEADINGS[key], lang))}</h2>${body}</section>`;
}

function roles(lang: Lang): string {
  return RESUME.roles
    .map((role) => {
      const steps = role.steps
        .map((step) => {
          const period = step.start && step.end ? `<span class="when">${span(step.start, step.end, lang)}</span>` : "";
          const bullets = step.bullets.map((bullet) => `<li>${markup(t(bullet, lang))}</li>`).join("");
          return `<div class="step"><h4><span>${escape(t(step.title, lang))}</span>${period}</h4><ul>${bullets}</ul></div>`;
        })
        .join("");
      const duration = role.duration ? `, ${escape(t(role.duration, lang))}` : "";
      return `<article class="role"><h3><span><strong>${escape(role.company)}</strong>, ${escape(t(role.place, lang))}</span>`
        + `<span class="when">${span(role.start, role.end, lang)}${duration}</span></h3>${steps}`
        + `<p class="stack">${escape(t(HEADINGS.stack, lang))}${colon(lang)}${escape(role.tech.join(", "))}</p></article>`;
    })
    .join("");
}

/** The page body for one language: header, sections, cartouche. */
export function cvBody(lang: Lang): string {
  const contact = [
    `<a href="mailto:${EMAIL}">${EMAIL}</a>`,
    `<a href="https://pierre.engineering/">pierre.engineering</a>`,
    `<a href="${LINKS.github}">${host(LINKS.github)}</a>`,
    `<a href="${LINKS.linkedin}">${host(LINKS.linkedin)}</a>`,
  ].join(" / ");
  const skills = RESUME.skills.map((skill) => `${escape(skill.name)} (${escape(t(skill.years, lang))})`).join(", ");
  const education = RESUME.education.map((fact) => `<p>${markup(t(fact.body, lang))}</p>`).join("");
  return `<header class="head">`
    + `<h1>${escape(RESUME.name)}<svg viewBox="0 0 190 10" aria-hidden="true"><path class="pen" d="M2 6 C 50 2, 120 9, 186 3"/></svg></h1>`
    + `<p class="title">${escape(t(RESUME.title, lang))}, ${escape(t(RESUME.location, lang))}</p>`
    + `<p class="contact">${contact}</p>`
    + `<p class="available">${escape(t(RESUME.availability, lang))}.</p></header>`
    + section("profile", lang, `<p>${markup(t(RESUME.profile, lang))}</p>`)
    + section("experience", lang, roles(lang))
    + section("education", lang, education)
    + section("skills", lang, `<p>${skills}.</p>`)
    + section("languages", lang, `<p>${markup(t(RESUME.languages, lang))}</p>`)
    + section("certification", lang, `<p>${markup(t(RESUME.certification, lang))}</p>`)
    + section("interests", lang, `<p>${markup(t(RESUME.outside, lang))}</p>`)
    + `<footer class="cart" aria-hidden="true"><div>${escape(RESUME.name)}</div><div>rev ${UPDATED["/about"]}</div>`
    + `<div class="wide">${escape(t(HEADINGS.live, lang))}${colon(lang)}pierre.engineering/about</div></footer>`;
}

/** SHA-256 of what one PDF is made of: its body, and the files that lay it out, line endings normalised. */
export function cvFingerprint(lang: Lang, read: (path: string) => string): string {
  const hash = createHash("sha256").update(cvBody(lang));
  for (const file of CV_FILES) hash.update(`\n${file}\n`).update(read(file).replace(/\r\n/g, "\n"));
  return hash.digest("hex");
}
