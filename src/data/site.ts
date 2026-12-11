export const PERSON = "noé valmont";
export const SITE_NAME = "Noé Valmont";

export const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap";

const GSAP_CDN = "https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist";

export type GsapPlugin = "Flip";

/** Pinned GSAP builds, each with its Subresource Integrity hash. */
export const GSAP_CORE = [
  { src: `${GSAP_CDN}/gsap.min.js`, integrity: "sha384-3vCAhD+a3BOliP3QqjQINn6ZWiZxoqu0WFxX5ZQZgqekDZuSb1mJBrrLMmu94H8f" },
  { src: `${GSAP_CDN}/ScrollTrigger.min.js`, integrity: "sha384-H2WL1iy/jKQQ7MTHU2hskZKNHTYWWD/KgKE1vCNnaWY8An2ESTh23KN/fTp8XS3j" },
  { src: `${GSAP_CDN}/SplitText.min.js`, integrity: "sha384-e98MX/fxZrUXA/6T+aCptryLfHgR2FpEmWxDbbPloHT0Qg79dEXKdLJ/iwD2lzxs" },
];

export const GSAP_PLUGINS: Record<GsapPlugin, { src: string; integrity: string }> = {
  Flip: { src: `${GSAP_CDN}/Flip.min.js`, integrity: "sha384-xR88kf2b8M3o5d6ggk7esxOrWIOpcbo46xvxry4lyanM4R2V7ZMwCgrEwNOfsQt0" },
};

/** Scripts every sheet runs, served as-is from public/. */
export const SHARED_SCRIPTS = ["/app.js", "/palette.js", "/motion.js"];

export type Section = "work" | "about" | "notes" | "contact";
