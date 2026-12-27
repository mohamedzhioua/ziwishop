import { z } from 'zod'
import { code, text } from '../../check-values.js'

/**
 * The code of a variant as it is kept: plain letters, digits and `. _ / -`. Small letters become capitals, so that `abc-1`
 * and `ABC-1` are never two codes.
 */
export const variantCode = text(40).pipe(
  z
    .string()
    .regex(/^[A-Za-z0-9._/-]+$/, code('not-valid'))
    .toUpperCase(),
)
