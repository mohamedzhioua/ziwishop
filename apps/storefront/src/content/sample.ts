import type { Route } from "next";

/** Sample content. The real menu and texts come from the admin later. */

type MenuEntry = {
  label: string;
  /** Set only when the page exists. Without it the entry is plain text. */
  href?: Route;
};

export const announcement =
  "Delivery in 2 to 4 working days. 30 days to return.";

export const menu: MenuEntry[] = [
  { label: "New" },
  { label: "Collection" },
  { label: "Sale" },
];

export const hero = {
  title: "Winter coats",
  line: "Long wool shapes for cold, open days.",
  image: {
    src: "/sample/hero.jpg",
    width: 1400,
    height: 934,
    alt: "A woman in a long grey wool coat standing among tall dry reeds under a cloudy sky",
  },
};

export const intro = {
  title: "The shop is being built",
  text: "Every piece will be shown in large photographs, with its size, fit, fabric and delivery cost in plain words.",
};
