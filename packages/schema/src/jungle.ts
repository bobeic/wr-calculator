import { z } from 'zod'

/** Where a jungle number comes from. `date` is the source's publish date (or, for a measurement, the session date). */
export const JungleSourceSchema = z.object({
  /** `estimate`: the owner's recollection, good enough to work with until it's measured. */
  kind: z.enum(['patch-notes', 'guide-site', 'estimate', 'measured']),
  url: z.string().url().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The source's own words, or what was measured and how. */
  quote: z.string().optional(),
}).strict()
export type JungleSource = z.infer<typeof JungleSourceSchema>

/**
 * One jungle number, from the patch it took effect (`since`) until a later fact with the same key replaces it.
 * `value: null` means no reliable source yet: it's on the measurement sheet.
 */
export const JungleFactSchema = z.object({
  key: z.string().regex(/^[a-z0-9]+(\.[a-zA-Z0-9]+)+$/),
  since: z.string(),
  label: z.string(),
  value: z.number().nullable(),
  unit: z.enum(['gold', 'xp', 'seconds', 'ratio', 'count', 'damage', 'hp']),
  sources: z.array(JungleSourceSchema),
  verifiedInGame: z.boolean(),
  note: z.string().optional(),
}).strict()
  .refine((fact) => fact.value === null || fact.sources.length > 0, { message: 'a known value needs a source' })
  .refine((fact) => !fact.verifiedInGame || fact.sources.some((source) => source.kind === 'measured'),
    { message: 'verifiedInGame needs a measured source' })
export type JungleFact = z.infer<typeof JungleFactSchema>
