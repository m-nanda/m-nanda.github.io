import { z, defineCollection } from 'astro:content';

const runSchema = z.object({
  title_id: z.string(),
  title_en: z.string().optional(),
  excerpt_id: z.string(),
  excerpt_en: z.string().optional(),
  category: z.enum(['Forecasting', 'NLP', 'Data-Eng', 'CV', 'ML-Ops', 'XAI', 'Other']),
  status: z.enum(['experiment', 'wip', 'deployed']).default('experiment'),
  year: z.string(),
  metric: z.object({ k: z.string(), v: z.string() }).optional(),
  metrics: z.array(z.object({ k: z.string(), v: z.string() })).optional(),
  impact_id: z.string().optional(),
  impact_en: z.string().optional(),
  warn: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  tags_en: z.array(z.string()).optional(),
  stack: z.string(),
  dataset: z.string().default('-'),
  period: z.string().optional(),
  role_id: z.string(),
  role_en: z.string().optional(),
  // cover: plot data (bars/scatter/interval), chart, terminal, atau diagram.
  // Kalau null, Cover.astro membuat sparkline generatif dari slug.
  cover: z.union([
    z.object({ kind: z.literal('chart'), a: z.array(z.number()), b: z.array(z.number()) }),
    z.object({ kind: z.literal('terminal'), lines: z.array(z.tuple([z.string(), z.string()])) }),
    z.object({ kind: z.literal('diagram'), nodes: z.array(z.string()) }),
    z.object({
      kind: z.literal('bars'), title: z.string().optional(),
      items: z.array(z.object({ label: z.string(), value: z.number(), hot: z.boolean().optional() })),
    }),
    z.object({
      kind: z.literal('scatter'), x: z.string().optional(), y: z.string().optional(),
      series: z.array(z.object({
        label: z.string(), color: z.string().optional(),
        points: z.array(z.tuple([z.number(), z.number()])),
      })),
    }),
    z.object({
      kind: z.literal('interval'), title: z.string().optional(), threshold: z.number().optional(),
      rows: z.array(z.object({ label: z.string(), lo: z.number(), mid: z.number(), hi: z.number() })),
    }),
  ]).nullable().default(null),
});

const noteSchema = z.object({
  title_id: z.string(),
  title_en: z.string().optional(),
  excerpt_id: z.string(),
  excerpt_en: z.string().optional(),
  type: z.enum(['eksperimen', 'catatan', 'case-study']).default('catatan'),
  date: z.coerce.date(),
  read: z.number().default(3),
  tags: z.array(z.string()).default([]),
  lang: z.enum(['id', 'en']).default('id'),   // ← BARU: penanda bahasa body
});

export const collections = {
  runs: defineCollection({ type: 'content', schema: runSchema }),
  notes: defineCollection({ type: 'content', schema: noteSchema }),
};

