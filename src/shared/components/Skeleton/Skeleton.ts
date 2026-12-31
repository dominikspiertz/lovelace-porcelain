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
 * As wide as this text, which nobody sees, so that a line breaks where it will with the real one.
 *
 * @param sample The words that will stand there, with zeros for the figures.
 */
export const renderSkeletonText = (sample: string): TemplateResult =>
  html`<span class=${clsx(base.skeleton, base.skeletonText)} aria-hidden="true">${sample}</span>`

/**
 * Fills a box whose size the given class or the parent sets.
 */
export const renderSkeletonBlock = (className?: string): TemplateResult =>
  html`<span class=${clsx(base.skeleton, base.skeletonBlock, className)} aria-hidden="true"></span>`

/**
 * Uneven heights for the bars of a chart, the same at every drawing.
 */
export const findPlaceholderShare = (index: number): number => 35 + ((index * 37) % 45)
