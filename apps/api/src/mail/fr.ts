import type { Words } from './words.js'

// The space before a colon is one that never breaks (docs/conventions/languages.md).
export const fr: Words = {
  subject: (number) => `Votre commande ${number}`,
  thanks: 'Merci pour votre commande',
  aboutSubject: (number) => `À propos de votre commande ${number}`,
  about: 'Un message au sujet de votre commande',
  order: (number) => `Commande ${number}`,
  received: 'Nous avons bien reçu votre commande.',
  weCall: 'Nous vous appellerons pour la confirmer avant d’expédier votre colis.',
  follow: 'Suivre votre commande',
  followWith: 'Il vous faudra le numéro de la commande et cette adresse e-mail.',
  items: 'Votre commande',
  kind: (colour, size) => `${colour}, taille ${size}`,
  pieces: 'Articles',
  delivery: 'Livraison',
  free: 'Offerte',
  total: 'Total',
  pay: { cash: (total) => `Vous réglerez ${total} en espèces à la livraison.` },
  address: 'Adresse de livraison',
  returnDays: (days) =>
    `Vous avez ${days} ${days === 1 ? 'jour' : 'jours'} après la réception de votre colis pour nous retourner un article.`,
  returnFree: 'Le retour est gratuit.',
  returnCosts: (fee) => `Les frais de retour s’élèvent à ${fee}.`,
  is: (what, value) => `${what}\u00a0: ${value}`,
  registration: 'N° d’immatriculation',
  vatNumber: 'N° de TVA',
  email: 'E-mail',
  phone: 'Téléphone',
}
