import { mutationOptions, queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  adminNotesAll,
  adminNotesLook,
  adminNotesSend,
  adminNotesWrite,
  type OrderNote,
  type OrderNotes,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { orderQuery } from './orderQuery'
import { asking } from './productQuery'

/** What the API takes. It judges; this is for the sentence that says why a note is refused. */
export const MOST_NOTE_SIGNS = 2000

/** The notes of an order. Their key begins as that of the order, so whatever reads that again reads them too. */
export const notesQuery = (id: string) =>
  queryOptions({
    queryKey: [...orderQuery(id).queryKey, 'notes'],
    queryFn: async ({ signal }) => {
      const { data } = await adminNotesAll({
        client: api,
        path: { shop: shopHere(), id },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    // As the order: an e-mail that waits goes out, and a colleague writes a note as well.
    refetchInterval: 60_000,
    ...asking,
  })

/** The e-mail of a note as it would go out now. Nothing is kept or sent. */
export const noteLook = (id: string) =>
  mutationOptions({
    mutationFn: async (text: string) => {
      const { data } = await adminNotesLook({
        client: api,
        path: { shop: shopHere(), id },
        body: { text },
        signal: answerWithin(),
        throwOnError: true,
      })
      return data
    },
    networkMode: 'always',
  })

export interface NewNote {
  /** Made once for each note that somebody begins. Sent again, it keeps and sends nothing more. */
  key: string
  text: string
  /** The mark of the e-mail that was looked at. Without it the note is for staff alone: that has a route of its own. */
  seen?: string
}

export const noteKeep = (id: string) =>
  mutationOptions({
    mutationFn: async ({ seen, ...note }: NewNote) => {
      const options = {
        client: api,
        path: { shop: shopHere(), id },
        signal: answerWithin(),
        throwOnError: true,
      } as const
      const { data } =
        seen === undefined
          ? await adminNotesWrite({ ...options, body: note })
          : await adminNotesSend({ ...options, body: { ...note, seen } })
      return data
    },
    onSuccess: (note: OrderNote, _sent, _result, { client }) => {
      client.setQueryData<OrderNotes>(
        notesQuery(id).queryKey,
        (now) => now && { notes: [note, ...now.notes.filter((one) => one.id !== note.id)] },
      )
    },
    // Also when it was refused, or no answer came: what stands on the page may be old by then.
    onSettled: (_note, _error, _sent, _result, { client }) => readAgain(client, id),
    networkMode: 'always',
  })

function readAgain(client: QueryClient, id: string) {
  // A list may count an e-mail that was given up until somebody writes.
  client.removeQueries({ queryKey: ['orders'], type: 'inactive' })
  void client.invalidateQueries({ queryKey: orderQuery(id).queryKey })
}
