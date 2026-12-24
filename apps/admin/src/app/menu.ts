/** The admin's menu, in order. `step` is the roadmap step that builds the page. */
export const menu = [
  { label: "Home", path: "/", step: 3 },
  { label: "Orders", path: "/orders", step: 3 },
  { label: "Products", path: "/products", step: 2 },
  { label: "Customers", path: "/customers", step: 3 },
  { label: "Discounts", path: "/discounts", step: 6 },
  { label: "Content", path: "/content", step: 6 },
  { label: "Reports", path: "/reports", step: 6 },
  { label: "Settings", path: "/settings", step: 7 },
] as const;

export type MenuItem = (typeof menu)[number];
