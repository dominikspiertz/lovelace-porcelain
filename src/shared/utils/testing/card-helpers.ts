/**
 * Stands in for Home Assistant's card helpers, which exist only in its frontend: a card becomes a
 * region named after its kind, with its options as text.
 */
export const createTestCardHelpers = async (): Promise<CardHelpers> =>
  await Promise.resolve({
    createCardElement: config => {
      const card = document.createElement('section')
      card.setAttribute('aria-label', `Home Assistant ${config.type} card`)
      card.textContent = JSON.stringify(config)

      return card
    },
  })
