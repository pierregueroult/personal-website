// Structured data (schema.org JSON-LD) for every sheet. SiteHead writes one @graph per page:
// the page itself, its breadcrumb trail, and whatever the page adds about its own subject.
// Nodes link by @id, and each page repeats the name and URL of what it links to, because
// a crawler reads one page at a time.
import { EMAIL, LINKS, ROLE, SITE_NAME } from "../data/site";
import { UPDATED } from "../data/updated";

export type Node = Record<string, unknown>;

/** The kinds of page schema.org names that this site has. */
export type PageType = "WebPage" | "ProfilePage" | "CollectionPage" | "ContactPage" | "AboutPage";

/** Section names for the breadcrumb, by first path segment. */
const SECTIONS: Record<string, string> = {
  work: "Work",
  notes: "Notes",
  "off-the-desk": "Off the desk",
};

const ref = (id: string): Node => ({ "@id": id });

export const personId = (site: URL): string => new URL("/#person", site).href;
export const websiteId = (site: URL): string => new URL("/#website", site).href;
export const pageId = (url: string): string => `${url}#page`;

/** Who the site is about and who wrote it, short enough to repeat on every page. */
export const author = (site: URL): Node => ({
  "@type": "Person",
  "@id": personId(site),
  name: SITE_NAME,
  url: new URL("/", site).href,
});

/** The employer, as its own site publishes it (https://altelis.com/mentions-legales). */
const altelis: Node = {
  "@type": "Organization",
  name: "Altelis",
  url: "https://altelis.com/",
  telephone: "+33 1 85 09 74 06",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Immeuble Le Concorde, 4 Rue Jacques Daguerre",
    postalCode: "92500",
    addressLocality: "Rueil-Malmaison",
    addressCountry: "FR",
  },
  contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: "+33 1 85 09 74 06", url: "https://altelis.com/contact" },
  sameAs: ["https://www.linkedin.com/company/altelis"],
};

/** The full record, on the cover and on /about. */
export function person(site: URL): Node {
  return {
    ...author(site),
    // Searches often drop the accent: name both spellings so the two read as one person.
    alternateName: "Pierre Gueroult",
    givenName: "Pierre",
    familyName: "Guéroult",
    jobTitle: ROLE,
    description: "Designs and builds software, from architecture to code, with agents in the loop and a human signing off.",
    email: `mailto:${EMAIL}`,
    address: { "@type": "PostalAddress", addressLocality: "Paris", addressRegion: "Île-de-France", addressCountry: "FR" },
    homeLocation: { "@type": "Place", name: "Paris, France" },
    sameAs: Object.values(LINKS),
    knowsLanguage: [
      { "@type": "Language", name: "French", alternateName: "fr" },
      { "@type": "Language", name: "English", alternateName: "en" },
      { "@type": "Language", name: "Arabic", alternateName: "ar" },
      { "@type": "Language", name: "Esperanto", alternateName: "eo" },
    ],
    knowsAbout: ["Software architecture", "Software design", "Artificial intelligence", "Java", "TypeScript", "Rust", "Python", "Web accessibility", "Coding agents"],
    alumniOf: [
      { "@type": "CollegeOrUniversity", name: "ESIEE Paris" },
      { "@type": "CollegeOrUniversity", name: "IUT de Rouen" },
    ],
    worksFor: altelis,
    hasCredential: { "@type": "EducationalOccupationalCredential", name: "Opquast, web quality, expert level (908/1000)", dateCreated: "2025-03" },
    hasOccupation: {
      "@type": "Occupation",
      name: ROLE,
      occupationLocation: { "@type": "City", name: "Paris" },
      skills: "Java, TypeScript, Rust, Python, React, Vue.js, Angular, Spring, .NET, PostgreSQL, Docker, CI/CD",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "work enquiries",
      email: EMAIL,
      url: new URL("/contact", site).href,
      availableLanguage: ["English", "French"],
    },
    mainEntityOfPage: new URL("/about", site).href,
  };
}

export function website(site: URL): Node {
  return {
    "@type": "WebSite",
    "@id": websiteId(site),
    url: new URL("/", site).href,
    name: SITE_NAME,
    alternateName: "pierre.engineering",
    description: "The portfolio, notes and résumé of Pierre Guéroult, drawn on a cutting mat.",
    inLanguage: "en",
    author: ref(personId(site)),
    publisher: ref(personId(site)),
    copyrightHolder: ref(personId(site)),
  };
}

/** Home, then each section, then the page: /off-the-desk/running reads Home, Off the desk, Running. */
export function breadcrumb(site: URL, path: string, name: string): Node | undefined {
  const segments = path.split("/").filter(Boolean);
  if (!segments.length) return undefined;
  const trail = [{ name: SITE_NAME, href: "/" }];
  segments.slice(0, -1).forEach((segment, i) => {
    trail.push({ name: SECTIONS[segment] ?? segment, href: `/${segments.slice(0, i + 1).join("/")}` });
  });
  trail.push({ name, href: path });
  const url = new URL(path, site).href;
  return {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: trail.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: new URL(crumb.href, site).href,
    })),
  };
}

interface PageInput {
  site: URL;
  path: string;
  /** The page's own name, without the site name. */
  name: string;
  description?: string;
  type: PageType;
  image?: string;
}

export function page({ site, path, name, description, type, image }: PageInput): Node {
  const url = new URL(path, site).href;
  const isCover = path === "/";
  return {
    "@type": type,
    "@id": pageId(url),
    url,
    name,
    ...(description && { description }),
    inLanguage: "en",
    ...(UPDATED[path] && { dateModified: UPDATED[path] }),
    isPartOf: { "@type": "WebSite", "@id": websiteId(site), name: SITE_NAME, url: new URL("/", site).href },
    author: author(site),
    ...(isCover || type === "ProfilePage" ? { mainEntity: ref(personId(site)), about: ref(personId(site)) } : {}),
    ...(image && { primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 } }),
    ...(!isCover && { breadcrumb: ref(`${url}#breadcrumb`) }),
  };
}

/** What the structured data needs to know about a published photo. */
export interface PhotoFacts { id: string; title: string; place: string; taken: string; rights: string }

/** A page's photos as a gallery, each with its author, its rights and where to ask to reuse it. */
export function photoGallery(site: URL, path: string, photos: PhotoFacts[]): Node {
  const url = new URL(path, site).href;
  const pierre = ref(personId(site));
  return {
    "@type": "ImageGallery",
    "@id": `${url}#photos`,
    isPartOf: ref(pageId(url)),
    associatedMedia: photos.map((photo) => ({
      "@type": "ImageObject",
      contentUrl: new URL(`/photos/${photo.id}.jpg`, site).href,
      name: photo.title,
      dateCreated: photo.taken.slice(0, 10),
      contentLocation: { "@type": "Place", name: photo.place },
      creator: pierre,
      creditText: "Pierre Guéroult",
      copyrightNotice: photo.rights,
      acquireLicensePage: new URL(`/contact?photo=${photo.id}`, site).href,
    })),
  };
}

/** What the structured data needs to know about a published note. */
export interface PostFacts { slug: string; title: string; description: string; published: string; tags: readonly string[]; minutes: number }

/** A published note, as a blog post of the notes index. */
export function blogPosting(site: URL, note: PostFacts, hasCard: boolean): Node {
  const url = new URL(`/notes/${note.slug}`, site).href;
  return {
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    headline: note.title,
    description: note.description,
    url,
    datePublished: note.published,
    dateModified: UPDATED[`/notes/${note.slug}`] ?? note.published,
    keywords: note.tags,
    timeRequired: `PT${note.minutes}M`,
    inLanguage: "en",
    image: new URL(`/og/${hasCard ? note.slug : "notes"}.png`, site).href,
    author: author(site),
    publisher: author(site),
    mainEntityOfPage: ref(pageId(url)),
    isPartOf: ref(new URL("/notes#blog", site).href),
  };
}

export function blog(site: URL, notes: Pick<PostFacts, "slug" | "title" | "published">[]): Node {
  return {
    "@type": "Blog",
    "@id": new URL("/notes#blog", site).href,
    name: `Notes, ${SITE_NAME}`,
    url: new URL("/notes", site).href,
    inLanguage: "en",
    author: author(site),
    blogPost: notes.map((note) => ({
      "@type": "BlogPosting",
      "@id": new URL(`/notes/${note.slug}#post`, site).href,
      headline: note.title,
      url: new URL(`/notes/${note.slug}`, site).href,
      datePublished: note.published,
    })),
  };
}

/** What the structured data needs to know about a case study. */
export interface CaseStudyFacts { slug: string; name: string; title: string; description: string; summary: string; published: string; language?: string; platform?: string }

/** A case study, as an article about the software it describes. */
export function techArticle(site: URL, study: CaseStudyFacts, hasCard: boolean): Node {
  const url = new URL(`/work/${study.slug}`, site).href;
  return {
    "@type": "TechArticle",
    "@id": `${url}#case-study`,
    headline: study.title,
    description: study.description,
    url,
    datePublished: study.published,
    dateModified: UPDATED[`/work/${study.slug}`] ?? study.published,
    image: new URL(`/og/${hasCard ? study.slug : "work"}.png`, site).href,
    inLanguage: "en",
    author: author(site),
    mainEntityOfPage: ref(pageId(url)),
    about: {
      "@type": "SoftwareSourceCode",
      name: study.name,
      description: study.summary,
      ...(study.language && { programmingLanguage: study.language }),
      ...(study.platform && { runtimePlatform: study.platform }),
      author: author(site),
    },
  };
}

/** An ordered list of links, for the pages that index other pages. */
export function itemList(site: URL, id: string, items: { name: string; href: string; description?: string }[]): Node {
  return {
    "@type": "ItemList",
    "@id": new URL(id, site).href,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: new URL(item.href, site).href,
      ...(item.description && { description: item.description }),
    })),
  };
}
