import { clsx } from 'clsx'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
import base from '../../theme/base.css'

/**
 * Stands where a figure or a word will be, in its line and size, so nothing moves when it arrives.
 * It has no text: a screen reader hears nothing of it.
 *
 * @param length The expected width in digits.
 */
export const renderSkeleton = (length: number): TemplateResult =>
  html`<span class=${base.skeleton} style="--pc-length: ${length}" aria-hidden="true"></span>`

/**
 * Fills a box whose size the given class or the parent sets.
 */
export const renderSkeletonBlock = (className?: string): TemplateResult =>
  html`<span class=${clsx(base.skeleton, base.skeletonBlock, className)} aria-hidden="true"></span>`

/**
 * Uneven heights for the bars of a chart, the same at every drawing.
 */
export const findPlaceholderShare = (index: number): number => 35 + ((index * 37) % 45)
