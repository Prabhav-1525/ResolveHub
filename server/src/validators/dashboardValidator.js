import { z } from 'zod'

export const statsQuerySchema = z.strictObject({})
export const activityQuerySchema = z.strictObject({
  limit: z.string().regex(/^[1-9]\d?$/, 'Expected a positive integer')
    .transform(Number).pipe(z.number().int().max(50)).default(10)
})
