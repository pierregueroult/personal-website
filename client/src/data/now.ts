// Now: one entry per revision, newest first. The page shows the first, the diff against the
// second, and every older one as history. A new revision goes on top; older ones stay as written,
// with `outcome` added to say what became of each line.

/** A line of a revision: "building", then what. */
export interface NowLine {
  term: string;
  text: string;
  link?: { label: string; href: string };
  /** Follow the line with the live clock in Paris. */
  clock?: boolean;
  /** Once the revision is superseded: what became of this line. Done lines are struck through. */
  outcome?: { done: boolean; note: string };
}

export interface Revision {
  /** "A", "B"... */
  id: string;
  /** The day it was approved, "2026-12-11". */
  date: string;
  /** A few words for the history list. */
  summary: string;
  lines: NowLine[];
}

export const REVISIONS: Revision[] = [
  {
    id: "B",
    date: "2026-12-14",
    summary: "no internship abroad",
    lines: [
      { term: "building", text: "Livie, at Altelis. On the side: k1ss, a self-hosted controller for Linux fleets and K3s clusters, and dupl3, a double-entry accounting app on Bun, Effect and Postgres." },
      { term: "learning", text: "Rust, through k1ss and sh1ft, an AI-native terminal for macOS. Java, through 2heaven, a linter with 37 rules, and small frameworks built on reflection.", link: { label: "The 2heaven case study", href: "/work/2heaven" } },
      { term: "looking for", text: "A software engineering role from September 2028.", link: { label: "Résumé", href: "/about" } },
      { term: "running", text: "Towards a marathon, in 2028." },
      { term: "where", text: "Paris, France.", clock: true },
    ],
  },
  {
    id: "A",
    date: "2026-12-11",
    summary: "first revision",
    lines: [
      { term: "building", text: "Livie, at Altelis. On the side: k1ss, a self-hosted controller for Linux fleets and K3s clusters, and dupl3, a double-entry accounting app on Bun, Effect and Postgres." },
      { term: "learning", text: "Rust, through k1ss and sh1ft, an AI-native terminal for macOS. Java, through 2heaven, a linter with 37 rules, and small frameworks built on reflection." },
      { term: "looking for", text: "An international internship now, and a software engineering role from September 2028.", link: { label: "Résumé", href: "/about" } },
      { term: "running", text: "Towards a marathon, in 2028." },
      { term: "where", text: "Paris, France.", clock: true },
    ],
  },
];

export const CURRENT = REVISIONS[0];
