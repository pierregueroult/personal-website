// The notes that are written and published, newest first: the RSS feed lists these.
// The index at /notes also shows notes still in draft, which link nowhere and stay out of the feed.
export interface PublishedNote {
  slug: string;
  title: string;
  description: string;
  published: string;
  tags: string[];
}

export const PUBLISHED_NOTES: PublishedNote[] = [
  {
    slug: "idempotency-keys",
    title: "Idempotency keys are a schema decision",
    description: "Why an idempotency key belongs in your database schema, with a state machine, the SQL and the failure cases.",
    published: "2026-11-18",
    tags: ["postgres", "apis"],
  },
];
