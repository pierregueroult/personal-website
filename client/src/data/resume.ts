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
const NOW: Text = { en: "now", fr: "aujourd'hui" };

/** "2025-09" as "Sep 2025" or "sept. 2025"; "now" as "now" or "aujourd'hui". */
export function formatMonth(month: string, lang: Lang): string {
  if (month === "now") return t(NOW, lang);
  const [year, index] = month.split("-");
  return `${MONTHS[lang][Number(index) - 1]} ${year}`;
}

export interface Step { title: Text; start?: string; end?: string; bullets: readonly Text[] }
export interface Role { company: string; logo: string; place: Text; start: string; end: string; duration?: Text; steps: readonly Step[]; tech: readonly string[] }
export interface Skill { name: string; years: Text; level: number; prod: boolean }
export interface Fact { label: Text; body: Text }
export interface Resume {
  name: string; title: Text; headline: Text; meta: readonly Text[]; location: Text; availability: Text;
  profile: Text; summary: readonly Text[]; roles: readonly Role[]; skills: readonly Skill[];
  education: readonly Fact[]; languages: Text; certification: Text; outside: Text;
}

// a no-break space, before the colon in French
const NB = " ";

export const RESUME: Resume = {
  name: "Pierre Guéroult",
  title: { en: "AI and software engineer", fr: "Ingénieur IA et logiciel" },
  headline: {
    en: "Artificial intelligence and software engineer. Designing and building software, from architecture to code.",
    fr: "Ingénieur en intelligence artificielle et logiciel. Conception et développement de logiciels, de l'architecture au code.",
  },
  meta: [
    { en: "Paris, France", fr: "Paris, France" },
    { en: "French, English", fr: "Français, anglais" },
    { en: "Apprentice at Altelis", fr: "Alternant chez Altelis" },
  ],
  location: { en: "Paris, France", fr: "Paris, France" },
  availability: {
    en: AVAILABILITY,
    fr: "Ouvert à un stage à l'international dès maintenant, et à des postes d'ingénieur logiciel à partir de septembre 2028",
  },
  /** CV only: the summary in two lines. */
  profile: {
    en: "Apprentice engineer at ESIEE Paris, and web and AI engineer at Altelis on Livie, an AI assistant for hotels. Three years of shipping web software, from architecture to code.",
    fr: "Élève ingénieur en alternance à l'ESIEE Paris, ingénieur web et IA chez Altelis sur Livie, un assistant IA pour les hôtels. Trois ans à livrer des logiciels web, de l'architecture au code.",
  },
  summary: [
    {
      en: "I am an apprentice engineer. I study computer science, design, architecture and development at ESIEE Paris, and I work at Altelis as a web and AI engineer, on Livie, the AI assistant Altelis builds for hotels.",
      fr: "Élève ingénieur en alternance, j'étudie l'informatique, la conception, l'architecture et le développement à l'ESIEE Paris, et je travaille chez Altelis comme ingénieur web et IA, sur Livie, l'assistant IA qu'Altelis conçoit pour les hôtels.",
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
      steps: [
        {
          title: { en: "Web and AI engineer, apprentice", fr: "Ingénieur web et IA, alternant" },
          bullets: [
            {
              en: "Altelis is a web and marketing agency for independent hotels: more than 500 hotel websites since 2014.",
              fr: `Altelis est une agence web et marketing pour les hôtels indépendants${NB}: plus de 500 sites d'hôtels depuis 2014.`,
            },
            {
              en: `In the team that designs, builds and maintains <a href="https://livie.info/">Livie</a>, its AI chatbot for hotels: it answers guests on the hotel's website and on the phone, in their own language, day and night.`,
              fr: `Dans l'équipe qui conçoit, développe et maintient <a href="https://livie.info/">Livie</a>, son chatbot IA pour les hôtels${NB}: il répond aux clients sur le site de l'hôtel et au téléphone, dans leur langue, jour et nuit.`,
            },
          ],
        },
      ],
      tech: ["Python", "React"],
    },
    {
      company: "Groupe Frame IP",
      logo: "FI",
      place: { en: "Eslettes, Normandy, on site", fr: "Eslettes, Normandie, sur site" },
      start: "2024-04",
      end: "2025-08",
      duration: { en: "1 yr 5 mo", fr: "1 an 5 mois" },
      steps: [
        {
          title: { en: "Web developer, apprentice", fr: "Développeur web, alternant" },
          start: "2024-08",
          end: "2025-08",
          bullets: [
            {
              en: "Built an internal tool with the Security Operations Center: <strong>6 analysts</strong> handle the incidents of <strong>20 clients</strong> with it.",
              fr: `Développement d'un outil interne avec le centre des opérations de sécurité${NB}: <strong>6 analystes</strong> y traitent les incidents de <strong>20 clients</strong>.`,
            },
            {
              en: "Designed and built the careers site: custom video player, authentication, content management.",
              fr: `Conception et développement du site carrières${NB}: lecteur vidéo sur mesure, authentification, gestion de contenu.`,
            },
            { en: "Built an export tool for the sales team.", fr: "Développement d'un outil d'export pour l'équipe commerciale." },
          ],
        },
        {
          title: { en: "Junior web developer", fr: "Développeur web junior" },
          start: "2024-06",
          end: "2024-08",
          bullets: [
            { en: "Worked on a CRM in Scrum, with Angular, C# .NET and Entity Framework.", fr: "Développement d'un CRM en Scrum, avec Angular, C# .NET et Entity Framework." },
            { en: "Reviewed merge requests on GitLab, automated CI/CD with Ansible.", fr: "Revue des merge requests sur GitLab, automatisation de la CI/CD avec Ansible." },
          ],
        },
        {
          title: { en: "Web developer intern", fr: "Stagiaire développeur web" },
          start: "2024-04",
          end: "2024-06",
          bullets: [
            {
              en: "Designed and built a ticketing system in the intranet, for internal issues.",
              fr: "Conception et développement d'un système de tickets dans l'intranet, pour les demandes internes.",
            },
            {
              en: "Added event ticketing to the intranet, to manage the group's partnerships.",
              fr: "Ajout d'une billetterie événementielle à l'intranet, pour gérer les partenariats du groupe.",
            },
          ],
        },
      ],
      tech: ["Vue.js", "Nuxt", "Prisma", "PHP", "MySQL", "Angular", "C# .NET"],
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
  education: [
    {
      label: { en: "education", fr: "formation" },
      body: {
        en: "<strong>ESIEE Paris</strong>, Université Gustave Eiffel. Engineering degree as an apprentice, computer science, design, architecture and development. 2025, now.",
        fr: "<strong>ESIEE Paris</strong>, Université Gustave Eiffel. Diplôme d'ingénieur en alternance, informatique, conception, architecture et développement. Depuis 2025.",
      },
    },
    {
      label: { en: "before", fr: "avant" },
      body: {
        en: "<strong>IUT de Rouen</strong>, BUT in multimedia and internet, web development and interactive media. 2022, 2025. Final-year project, Selenite: Lost Contact, ranked first in the class.",
        fr: "<strong>IUT de Rouen</strong>, BUT Métiers du multimédia et de l'internet, parcours développement web et dispositifs interactifs. 2022 à 2025. Projet de fin d'études, Selenite: Lost Contact, classé premier de la promotion.",
      },
    },
  ],
  languages: {
    en: "French, native. English, TOEIC 960 out of 990 and Cambridge B2. Arabic, Duolingo score 20. Esperanto, learning it, Duolingo score 10.",
    fr: "Français, langue maternelle. Anglais, TOEIC 960 sur 990 et Cambridge B2. Arabe, score Duolingo 20. Espéranto, en apprentissage, score Duolingo 10.",
  },
  certification: {
    en: "Opquast, web quality, expert level: 908 out of 1000. March 2025.",
    fr: `Opquast, qualité web, niveau expert${NB}: 908 sur 1000. Mars 2025.`,
  },
  outside: {
    en: "Strength training, video editing. Former treasurer of a student association.",
    fr: "Musculation, montage vidéo. Ancien trésorier d'une association étudiante.",
  },
};
