export const PERSON = "pierre guéroult";
export const SITE_NAME = "Pierre Guéroult";

export type Section = "work" | "about" | "notes" | "off-the-desk" | "contact";

/** The public address, forwarded by Cloudflare Email Routing and sent through Resend. */
export const EMAIL = "hello@pierre.engineering";

export const LINKS = {
  github: "https://github.com/pierregueroult",
  linkedin: "https://www.linkedin.com/in/pierregueroult/",
  instagram: "https://www.instagram.com/pierre.gueroult/",
  x: "https://x.com/pierreiscoding",
} as const;

/** The site's own source, public, with the rules coding agents follow in it (AGENTS.md). */
export const REPO = "https://github.com/pierregueroult/personal-website";

/** The role, on the cover, /about, llms.txt and the JSON-LD. */
export const ROLE = "Backend software engineer";

/** What has shipped so far, on the cover and on /about: change the two numbers here. */
export const SHIPPED = { apps: 5, tools: 2 } as const;

/** Livie conversations on /about: the same figure as the résumé. */
export const LIVIE = { conversations: 8300, month: "August 2026" } as const;

/** The noun for a count: "tool" for 1, "tools" otherwise. */
export const plural = (count: number, noun: string): string => (count === 1 ? noun : `${noun}s`);

/** Where things stand, on the cover, /about and llms.txt. */
export const AVAILABILITY = "Open to software engineering roles from September 2028";
