import type { ShouldBlockFn } from '@tanstack/react-router'

/** Whether somebody leaves. A place on the same page leaves everything where it is. */
export const isAnotherPage: ShouldBlockFn = ({ current, next }) => current.pathname !== next.pathname
