import type { Words } from './words.js'

export const en: Words = {
  subject: (number) => `Your order ${number}`,
  thanks: 'Thank you for your order',
  aboutSubject: (number) => `About your order ${number}`,
  about: 'A message about your order',
  order: (number) => `Order ${number}`,
  received: 'We have received your order.',
  weCall: 'We will call you to confirm it before we send your parcel.',
  items: 'Your order',
  kind: (colour, size) => `${colour}, size ${size}`,
  pieces: 'Pieces',
  delivery: 'Delivery',
  free: 'Free',
  total: 'Total',
  pay: { cash: (total) => `You pay ${total} in cash when your parcel arrives.` },
  address: 'Delivery address',
  returnDays: (days) =>
    `You have ${days} ${days === 1 ? 'day' : 'days'} from the day your parcel arrives to return a piece.`,
  returnFree: 'Returns are free.',
  returnCosts: (fee) => `A return costs ${fee}.`,
  is: (what, value) => `${what}: ${value}`,
  registration: 'Company number',
  vatNumber: 'VAT number',
  email: 'E-mail',
  phone: 'Phone',
}
