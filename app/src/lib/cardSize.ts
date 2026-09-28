/** Below this width (CSS px, about 1.9 cm) a card is hard to hit for a small or unsteady finger. */
export const MIN_COMFORTABLE_CARD_PX = 72

/** Mirrors the board's layout tokens (tokens.css): gutter and gap grow on tablets. */
const TABLET_PX = 768
const layout = (viewport: number) =>
  viewport >= TABLET_PX ? { gutter: 28, gap: 20 } : { gutter: 16, gap: 14 }
const CARD_MAX_PX = 300

/** Roughly how wide each card is on a screen `viewport` px wide with `columns` cards in a row. */
export function estimatedCardWidth(columns: number, viewport: number): number {
  const { gutter, gap } = layout(viewport)
  const grid = Math.min(viewport - 2 * gutter, columns * CARD_MAX_PX + (columns - 1) * gap)
  return (grid - (columns - 1) * gap) / columns
}

/** True when this many cards in a row would make each card uncomfortably small on this screen. */
export function cardsLookSmall(columns: number, viewport: number): boolean {
  return estimatedCardWidth(columns, viewport) < MIN_COMFORTABLE_CARD_PX
}
