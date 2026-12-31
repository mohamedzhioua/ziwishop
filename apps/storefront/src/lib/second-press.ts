/** So long after an answer a press is still the second one of a double tap. */
const TOO_SOON = 500

const answers = new Map<string, number>()

/** Says that the press on this button was answered. */
export const answered = (button: string) => void answers.set(button, performance.now())

/**
 * Whether a press on this button is no wish of its own. A mouse counts its clicks (`detail`), some phones give two single ones
 * for a double tap, and a key counts none.
 */
export const isSecondPress = (button: string, { detail }: { detail: number }) =>
  detail > 1 || (detail === 1 && performance.now() - (answers.get(button) ?? -Infinity) < TOO_SOON)
