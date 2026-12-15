// Content collections: one MDX file per piece of writing. The schema is the contract an agent
// fills in from a draft; a missing or malformed field stops the build.
// https://docs.astro.build/en/guides/content-collections/
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { NOTE_TAGS, PREVIEWS } from "./data/notes";
import { WORK_STATUS, WORK_TAGS } from "./data/work";

// YAML reads an unquoted 2026-11-18 as a Date: bring it back to the string every page prints.
const day = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date as YYYY-MM-DD"),
);

const notes = defineCollection({
  loader: glob({ base: "./src/content/notes", pattern: "*.mdx" }),
  schema: z
    .object({
      title: z.string().min(10).max(90),
      /** Meta description and RSS summary: one sentence, under 160 characters. */
      description: z.string().min(40).max(160),
      /** The paragraph under the title. */
      dek: z.string().min(40).max(320),
      published: day,
      /** Bump when the content changes for a reader. */
      updated: day,
      tags: z.array(z.enum(NOTE_TAGS)).min(1).max(3),
      /** The meta strip under the dek. */
      topic: z.string().max(40),
      level: z.enum(["Introductory", "Intermediate", "Advanced"]),
      code: z.string().max(40).optional(),
      minutes: z.number().int().min(1).max(60),
      /** "note 23": its number in the series of notes, drafts included. */
      number: z.number().int().min(1),
      /** One or two words for the cartouche, "idempotency". */
      cartouche: z.string().max(24),
      /** The thumbnail the notes index draws on hover. */
      preview: z.enum(PREVIEWS),
      /** Words the ⌘K palette also matches. */
      keywords: z.array(z.string()).default([]),
    })
    .refine((note) => note.updated >= note.published, { message: "updated is before published", path: ["updated"] }),
});

// A project: its drawer in the plan chest from the frontmatter, and a case study at /work/<id>
// when `caseStudy` is set and the file has a body.
const work = defineCollection({
  loader: glob({ base: "./src/content/work", pattern: "*.mdx" }),
  schema: z
    .object({
      /** The drawer label, "A-01"; drawers are filed in this order. */
      ref: z.string().regex(/^A-\d{2}$/),
      name: z.string().max(16),
      /** The line next to the drawer label. */
      what: z.string().max(70),
      /** Three or four words, for lists: "Alert deduplication". */
      short: z.string().max(40),
      year: z.number().int().min(2000).max(2100),
      status: z.enum(Object.keys(WORK_STATUS) as [keyof typeof WORK_STATUS]),
      tags: z.array(z.enum(WORK_TAGS)).min(1),
      problem: z.string(),
      decision: z.string(),
      result: z.string(),
      role: z.string().max(60),
      /** "rust / s3 / bazel remote api" */
      stack: z.string().max(60),
      /** A before and after bar pair; ratio is the after bar's length, before being 1. */
      dim: z.object({ label: z.string(), before: z.string(), after: z.string(), ratio: z.number().gt(0).lte(1), caption: z.string() }).optional(),
      /** A link under the facts, when there is no case study: "the note it led to". */
      link: z.object({ text: z.string(), href: z.string().startsWith("/") }).optional(),
      /** Shows "case study in progress" in the drawer. */
      wip: z.boolean().default(false),
      /** One line for llms.txt, after the name: "what it is. What changed." */
      llms: z.string().max(140),
      caseStudy: z
        .object({
          title: z.string().min(10).max(90),
          /** The browser tab and search result title, when it differs from the heading. */
          pageTitle: z.string().max(70).optional(),
          description: z.string().min(40).max(160),
          dek: z.string().min(40).max(320),
          published: day,
          updated: day,
          /** The meta strip under the dek: up to five term and detail pairs. */
          meta: z.array(z.object({ term: z.string().max(16), detail: z.string().max(50) })).min(2).max(5),
          /** The big number above the body, and the dim bars next to it. */
          headline: z.object({
            value: z.string(),
            /** Counts up to this on scroll; format "time" reads it as minutes. */
            count: z.number().optional(),
            format: z.enum(["time"]).optional(),
            caption: z.string(),
            dimCaption: z.string(),
          }).optional(),
          /** In place of the headline: a fault told run by run, one cell per run, one grid per row. */
          runs: z.object({
            command: z.string().max(40),
            /** Shown after the command, as a shell comment. */
            comment: z.string().max(40),
            /** The dim bars under the grids. */
            dimCaption: z.string().max(80),
            total: z.number().int().min(1).max(400),
            rows: z.array(z.object({ label: z.string().max(24), done: z.number().int().min(0), caption: z.string().max(60) })).min(1).max(3),
          })
            .refine((runs) => runs.rows.every((row) => row.done <= runs.total), { message: "a row finishes more runs than it has", path: ["rows"] })
            .optional(),
          /** For the JSON-LD SoftwareSourceCode. */
          language: z.string().optional(),
          platform: z.string().optional(),
        })
        .refine((study) => study.updated >= study.published, { message: "updated is before published", path: ["updated"] })
        .refine((study) => !(study.headline && study.runs), { message: "a case study opens on a headline or on runs, not both", path: ["runs"] })
        .optional(),
    })
    .refine((project) => !(project.caseStudy && project.wip), { message: "a project with a case study is not in progress", path: ["wip"] })
    .refine((project) => !(project.caseStudy && project.link), { message: "the case study is the drawer's link", path: ["link"] })
    .refine((project) => !(project.caseStudy?.headline && !project.dim), { message: "a headline needs dim bars", path: ["dim"] }),
});

// An off-the-desk chapter: a hobby measured like a system, one page at /off-the-desk/<id> and a
// card on the hub. The card's drawing is src/components/chapter/cards/<id>.astro.
const chapters = defineCollection({
  loader: glob({ base: "./src/content/chapters", pattern: "*.mdx" }),
  schema: z.object({
    /** Chapters run in this order; "chapter 01". */
    number: z.number().int().min(1).max(99),
    /** The hub card's "detail A". */
    letter: z.string().regex(/^[A-Z]$/),
    title: z.string().max(30),
    /** Meta description: what is measured, under 200 characters. */
    description: z.string().min(40).max(200),
    /** The paragraph under the title. */
    lede: z.string().min(40).max(260),
    season: z.number().int().min(2000).max(2100),
    updated: day,
    /** One or two sentences on the hub card. */
    summary: z.string().max(110),
    /** Where the "next" link at the bottom goes; the next chapter by default. */
    next: z.object({ label: z.string(), text: z.string(), href: z.string().startsWith("/") }).optional(),
    /** The chapter shows photographs: keep its images out of image search, the page stays indexed. */
    noimageindex: z.boolean().default(false),
  }),
});

export const collections = { notes, work, chapters };
