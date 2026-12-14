export const PERSON = "pierre guéroult";
export const SITE_NAME = "Pierre Guéroult";

export type Section = "work" | "about" | "notes" | "contact";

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

/** What has shipped so far, on the cover and on /about: change the two numbers here. */
export const SHIPPED = { services: 0, tools: 0 } as const;

/** Where things stand, on the cover, /about and llms.txt. */
export const AVAILABILITY = "Open to an international internship now, and to software engineering roles from September 2028";
