/**
 * Whether a card says that it is still loading. No role reaches the attribute through all the
 * shadow roots, so it is looked for here and not in a spec.
 */
export const isBusy = (root: ParentNode = document.body): boolean =>
  [...root.querySelectorAll('*')].some(
    element =>
      element.getAttribute('aria-busy') === 'true' ||
      (!!element.shadowRoot && isBusy(element.shadowRoot))
  )
