import type { ProblemDetails, WrongField } from '@ziwishop/api-client'

/**
 * Each value that the API refused, with its reason: what is not well formed (400) and what a rule refuses (409) come in the
 * same list. Empty when it failed in another way, or gave no answer.
 */
export const wrongFields = (error: unknown): WrongField[] => (error as Partial<ProblemDetails> | null)?.fields ?? []

/** Whether the API gave this save up because the same thing is being saved elsewhere. Then it is certain that nothing was kept. */
export const isBeingSaved = (error: unknown) =>
  (error as Partial<ProblemDetails> | null)?.type === '/problems/being-saved'

/** Whether no e-mail can go out for this order: it has no address, or it was erased. */
export const hasNoAddress = (error: unknown) =>
  (error as Partial<ProblemDetails> | null)?.type === '/problems/no-address'

/** Whether the API has nothing with the id in the address, or says that it is no id at all. */
export const isUnknown = (error: unknown) =>
  (error as Partial<ProblemDetails> | null)?.status === 404 || wrongFields(error).length > 0
