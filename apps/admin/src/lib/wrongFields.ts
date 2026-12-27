import type { ProblemDetails, WrongField } from '@ziwishop/api-client'

/**
 * Each value that the API refused, with its reason: what is not well formed (400) and what a rule refuses (409) come in the
 * same list. Empty when it failed in another way, or gave no answer.
 */
export const wrongFields = (error: unknown): WrongField[] => (error as Partial<ProblemDetails> | null)?.fields ?? []
