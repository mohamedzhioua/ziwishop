/**
 * The tax that is in an amount, with a rate in percent: whole coins, half a coin up. Of `a` with the rate `r` it is
 * `a × r / (100 + r)`. No order is so large that this division rounds by itself.
 */
export const taxIn = (amount: number, rate: number) => Math.round((amount * rate) / (100 + rate))
