import type { createFormatter } from 'next-intl'

/** The only place that turns whole millimetres into text: 545 is "54.5 cm". The digits are 0 to 9, as in a price. */
export const centimetresText = (format: ReturnType<typeof createFormatter>, millimetres: number): string =>
  format.number(millimetres / 10, { style: 'unit', unit: 'centimeter', numberingSystem: 'latn' })
