// The résumé, in English and French: /about renders the English, `bun run cv` prints both PDFs.
// Text may hold two tags, <a href="https://..."> and <strong>; nothing else (tests/resume.test.ts).
import { AVAILABILITY } from "./site";

export type Lang = "en" | "fr";
export type Text = Readonly<Record<Lang, string>>;

export const t = (text: Text, lang: Lang): string => text[lang];

const MONTHS: Readonly<Record<Lang, readonly string[]>> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
};
const NOW: Text = { en: "present", fr: "aujourd'hui" };

/** "2025-09" as "Sep 2025" or "sept. 2025"; "now" as "present" or "aujourd'hui". */
export function formatMonth(month: string, lang: Lang): string {
  if (month === "now") return t(NOW, lang);
  const [year, index] = month.split("-");
  return `${MONTHS[lang][Number(index) - 1]} ${year}`;
}

export interface Step { title: Text; start?: string; end?: string; bullets: readonly Text[] }
export interface Role {
  company: string; logo: string; place: Text; start: string; end: string;
  /** One line on the product, before the steps. */
  context?: Text;
  steps: readonly Step[]; tech: readonly string[];
}
export interface Skill { name: string; years: Text; level: number; prod: boolean }
export interface Fact { label: Text; body: Text }
/** A line of keywords on the CV, such as "Languages: TypeScript, Python". */
export interface SkillGroup { label: Text; items: Text }
export interface Project { name: string; context: Text; bullets: readonly Text[] }
export interface Resume {
  name: string; title: Text; headline: Text; meta: readonly Text[]; location: Text; availability: Text;
  profile: Text; summary: readonly Text[]; roles: readonly Role[]; projects: readonly Project[];
  skills: readonly Skill[]; skillGroups: readonly SkillGroup[];
  education: readonly Fact[]; languages: Text; certification: Text; outside: Text;
}

// a no-break space, before the colon in French
const NB = " ";

export const RESUME: Resume = {
  name: "Pierre Guéroult",
  title: { en: "Backend software engineer", fr: "Ingénieur logiciel backend" },
  headline: {
    en: "Backend engineer. Distributed, fault-tolerant AI systems in Python and TypeScript, measured and tested, from architecture to code.",
    fr: "Ingénieur backend. Systèmes IA distribués et tolérants aux pannes en Python et TypeScript, mesurés et testés, de l'architecture au code.",
  },
  meta: [
    { en: "Paris, France", fr: "Paris, France" },
    { en: "French, English", fr: "Français, anglais" },
    { en: "Apprentice at Altelis", fr: "Alternant chez Altelis" },
  ],
  location: { en: "Paris, France", fr: "Paris, France" },
  availability: {
    en: AVAILABILITY,
    fr: "Ouvert à des postes d'ingénieur logiciel à partir de septembre 2028",
  },
  /** CV only: the summary in a few lines. */
  profile: {
    en: "Backend engineer building distributed, fault-tolerant AI systems in Python and TypeScript. Engineering student at ESIEE Paris and apprentice at Altelis; I pair coding agents with rigorous testing, benchmarks and code review.",
    fr: `Ingénieur backend${NB}: systèmes IA distribués et tolérants aux pannes en Python et TypeScript. Élève ingénieur à l'ESIEE Paris et alternant chez Altelis${NB}; j'associe agents de code, tests rigoureux, mesures et revue de code.`,
  },
  summary: [
    {
      en: "I am a software engineer in a 3-year engineering apprenticeship: I study computer science, design, architecture and development at ESIEE Paris, and I work at Altelis on Livie, an AI assistant that answers hotel guests by chat and by phone.",
      fr: `Ingénieur logiciel en alternance pour 3 ans, j'étudie l'informatique, la conception, l'architecture et le développement à l'ESIEE Paris, et je travaille chez Altelis sur Livie, un assistant IA qui répond aux clients des hôtels par chat et au téléphone.`,
    },
    {
      en: "I use coding agents every day, and I own every line they write: tests before refactors, latency measured rather than guessed, security reviews, and budgets checked in CI decide what ships.",
      fr: `J'utilise des agents de code tous les jours, et je reste responsable de chaque ligne qu'ils écrivent${NB}: des tests avant chaque refonte, des latences mesurées plutôt que supposées, des revues de sécurité et des budgets vérifiés en CI décident de ce qui part en production.`,
    },
    {
      en: "Before that: a BUT in multimedia and internet at IUT de Rouen, and a year and a half as an intern, then an apprentice web developer, at Groupe Frame IP.",
      fr: `Avant cela${NB}: un BUT Métiers du multimédia et de l'internet à l'IUT de Rouen, et un an et demi chez Groupe Frame IP, en stage puis en alternance comme développeur web.`,
    },
  ],
  roles: [
    {
      company: "Altelis",
      logo: "AL",
      place: { en: "Apprenticeship, Rueil-Malmaison, on site", fr: "Alternance, Rueil-Malmaison, sur site" },
      start: "2025-09",
      end: "now",
      context: {
        en: `<a href="https://livie.info/">Livie</a>, an AI hotel chatbot on 79 client sites (8,300 conversations in August 2026), with a voice receptionist for some clients. Working across product engineering, client onboarding and R&D.`,
        fr: `<a href="https://livie.info/">Livie</a>, chatbot IA pour hôtels sur 79 sites clients (8 300 conversations en août 2026), avec un standard vocal chez certains clients. Entre développement produit, mise en place client et R&D.`,
      },
      steps: [
        {
          title: { en: "Software engineer (AI), apprentice", fr: "Ingénieur logiciel (IA), alternant" },
          bullets: [
            {
              en: "Built a multi-store search service (NestJS, Elasticsearch), indexed per store and language; <strong>107 tests</strong> in CI.",
              fr: `Recherche produits multi-boutiques (NestJS, Elasticsearch), index par boutique et langue${NB}; <strong>107 tests</strong> en CI.`,
            },
            {
              en: "Built multi-hotel booking tools (Python, FastAPI, LangChain) and set up <strong>4 client assistants</strong> with hotel teams.",
              fr: `Outils multi-hôtels (Python, FastAPI, LangChain)${NB}; <strong>4 assistants clients</strong> mis en place avec les hôtels.`,
            },
            {
              en: "Built a real-time voice receptionist (Python WebSocket proxy, React, OpenAI Realtime, Gemini Live), live for some clients, with resumable calls and per-call cost tracking; in R&D, grew its tests from <strong>5 to 132</strong>.",
              fr: `Standard vocal temps réel (proxy WebSocket Python, React, OpenAI Realtime, Gemini Live), en service chez certains clients, avec reprise d'appel et suivi du coût par appel${NB}; en R&D, tests passés de <strong>5 à 132</strong>.`,
            },
            {
              en: "In R&D, designed and benchmarked a fault-tolerant platform (TypeScript, PostgreSQL RLS, queues): <strong>zero message loss</strong> across 12 forced kills, 26 ms p50 overhead, 30/30 test calls kept.",
              fr: `En R&D, plateforme tolérante aux pannes conçue et mesurée (TypeScript, RLS PostgreSQL, files)${NB}: <strong>aucun message perdu</strong> sur 12 arrêts forcés, 26 ms de surcoût médian, 30/30 appels de test tenus.`,
            },
            {
              en: "In R&D, picked the agent runtime by fault injection: <strong>0 duplicate bookings</strong> in 400 actions, vs 4 with Mastra.",
              fr: `En R&D, moteur d'agent choisi par injection de pannes${NB}: <strong>0 double réservation</strong> sur 400 actions (4 avec Mastra).`,
            },
          ],
        },
      ],
      tech: ["Python", "FastAPI", "TypeScript", "React", "PostgreSQL", "Elasticsearch"],
    },
    {
      company: "Groupe Frame IP",
      logo: "FI",
      place: { en: "Eslettes, Normandy, on site", fr: "Eslettes, Normandie, sur site" },
      start: "2024-04",
      end: "2025-08",
      steps: [
        {
          title: { en: "Web developer, apprentice", fr: "Développeur web, alternant" },
          start: "2024-08",
          end: "2025-08",
          bullets: [
            {
              en: "Built the security team's incident tool on a custom zero-dependency PHP framework: <strong>6 analysts</strong>, 20 clients.",
              fr: `Outil d'incidents du SOC sur un framework PHP maison sans dépendance${NB}: <strong>6 analystes</strong>, 20 clients.`,
            },
            {
              en: "Built the careers site (Nuxt, C# .NET, FFmpeg) and a sales export tool.",
              fr: "Site carrières (Nuxt, C# .NET, FFmpeg) et outil d'export commercial.",
            },
          ],
        },
        {
          title: { en: "Web developer intern, then junior developer", fr: "Stagiaire, puis développeur web junior" },
          start: "2024-04",
          end: "2024-08",
          bullets: [
            {
              en: "Shipped CRM features in Angular and C# .NET in a Scrum team.",
              fr: "Fonctionnalités d'un CRM en Angular et C# .NET, en équipe Scrum.",
            },
          ],
        },
      ],
      tech: ["PHP", "MySQL", "Vue.js", "Nuxt", "C# .NET", "Angular"],
    },
  ],
  projects: [
    {
      name: "pierre.engineering",
      context: { en: "personal site, 2026", fr: "site personnel, 2026" },
      bullets: [
        {
          en: "Dependency-free Rust web server; every page under 14 KB compressed.",
          fr: `Serveur web Rust sans dépendance${NB}; pages sous 14 Ko compressées.`,
        },
      ],
    },
    {
      name: "Selenite: Lost Contact",
      context: {
        en: "IUT de Rouen, 2025, final-year team project ranked first in class",
        fr: "IUT de Rouen, 2025, projet de fin d'études classé premier de la promotion",
      },
      bullets: [
        {
          en: "Led the team; built the website (Next.js, Three.js) and most of the Unity game in C#.",
          fr: `Chef de projet${NB}; site (Next.js, Three.js) et essentiel du jeu Unity en C#.`,
        },
      ],
    },
  ],
  skills: [
    { name: "TypeScript", years: { en: "2.7 yr, prod", fr: "2,7 ans, production" }, level: 0.68, prod: true },
    { name: "Java", years: { en: "1.5 yr, school", fr: "1,5 an, école" }, level: 0.38, prod: false },
    { name: "PHP", years: { en: "1.4 yr, prod", fr: "1,4 an, production" }, level: 0.35, prod: true },
    { name: "Python", years: { en: "1.3 yr, prod", fr: "1,3 an, production" }, level: 0.33, prod: true },
    { name: "Rust", years: { en: "0.5 yr, side", fr: "0,5 an, perso" }, level: 0.13, prod: false },
    { name: "C#", years: { en: "0.3 yr, prod", fr: "0,3 an, production" }, level: 0.06, prod: true },
  ],
  skillGroups: [
    {
      label: { en: "Backend and reliability", fr: "Backend et fiabilité" },
      items: {
        en: "FastAPI, NestJS, PostgreSQL, Elasticsearch, Redis, queues, fault tolerance, benchmarks",
        fr: "FastAPI, NestJS, PostgreSQL, Elasticsearch, Redis, files, tolérance aux pannes, mesures",
      },
    },
    { label: { en: "Languages", fr: "Langages" }, items: { en: "TypeScript, Python, Java, Rust, C#, PHP, SQL", fr: "TypeScript, Python, Java, Rust, C#, PHP, SQL" } },
    {
      label: { en: "AI engineering", fr: "Ingénierie IA" },
      items: {
        en: "LLM agents, tool calling, real-time voice, LangChain, LangGraph, AI SDK, MCP, evals",
        fr: "agents LLM, appels d'outils, voix temps réel, LangChain, LangGraph, AI SDK, MCP, évaluations",
      },
    },
    {
      label: { en: "Tooling and frontend", fr: "Outillage et frontend" },
      items: {
        en: "Docker, Linux, CI/CD, testing, code review, coding agents, React, Next.js, Vue",
        fr: "Docker, Linux, CI/CD, tests, revue de code, agents de code, React, Next.js, Vue",
      },
    },
  ],
  education: [
    {
      label: { en: "education", fr: "formation" },
      body: {
        en: "<strong>ESIEE Paris</strong>, Université Gustave Eiffel. Diplôme d'Ingénieur in computer science (Master's level), expected 2028.",
        fr: `<strong>ESIEE Paris</strong>, Université Gustave Eiffel. Diplôme d'ingénieur en informatique (grade de master), prévu en 2028.`,
      },
    },
    {
      label: { en: "before", fr: "avant" },
      body: {
        en: "<strong>IUT de Rouen</strong>, Bachelor of Technology (BUT) in web development and multimedia, 2022 - 2025.",
        fr: `<strong>IUT de Rouen</strong>, BUT et DUT Métiers du multimédia et de l'internet, parcours développement web, 2022 - 2025.`,
      },
    },
  ],
  languages: {
    en: "French, native. English: TOEIC 960/990, Cambridge B2.",
    fr: `Français, langue maternelle. Anglais${NB}: TOEIC 960/990, Cambridge B2.`,
  },
  certification: {
    en: "Opquast web quality, expert, 908/1000. Anthropic: Building with the Claude API; Model Context Protocol.",
    fr: `Opquast qualité web, expert, 908/1000. Anthropic${NB}: Building with the Claude API${NB}; Model Context Protocol.`,
  },
  outside: {
    en: "Strength training, video editing. Former treasurer of a student association.",
    fr: "Musculation, montage vidéo. Ancien trésorier d'une association étudiante.",
  },
};
