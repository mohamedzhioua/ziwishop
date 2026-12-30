/** The admin's menu, in order. `name` is its text under `Menu` in `src/messages/`, `step` the roadmap step that builds the page. */
export const menu = [
  { name: 'home', path: '/', step: 3 },
  { name: 'orders', path: '/orders', step: 3 },
  { name: 'products', path: '/products', step: 1 },
  { name: 'customers', path: '/customers', step: 3 },
  { name: 'discounts', path: '/discounts', step: 6 },
  { name: 'content', path: '/content', step: 6 },
  { name: 'reports', path: '/reports', step: 6 },
  { name: 'settings', path: '/settings', step: 3 },
] as const

export type MenuItem = (typeof menu)[number]
