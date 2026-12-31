/**
 * Who sells here. The e-mail of an order names it, and later the pages of the law do (plan 07). The owner gives these facts: until
 * then each is empty, and an empty one is left out. Nobody fills one in by guessing.
 */
export interface Business {
  /** As it is registered. The shop itself is called ZIWI. */
  name: string
  /** Such as SARL or Ltd. */
  legalForm: string
  /** In the register of companies. */
  registration: string
  vatNumber: string
  /** On one line. */
  address: string
  /** For questions of a buyer. */
  email: string
  phone: string
}

export const BUSINESS: Business = {
  name: '',
  legalForm: '',
  registration: '',
  vatNumber: '',
  address: '',
  email: '',
  phone: '',
}
