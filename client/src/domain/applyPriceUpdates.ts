import type { PriceRow, PriceUpdateBatch } from './price'

/** Applies a compact update batch while preserving the existing row order. */
export function applyPriceUpdates(
  existingItems: readonly PriceRow[],
  batch: PriceUpdateBatch,
): PriceRow[] {
  const priceById = new Map<number, number>()

  for (const [index, id] of batch.ids.entries()) {
    priceById.set(id, batch.prices[index])
  }

  return existingItems.map((item) => {
    const nextPrice = priceById.get(item.id)

    if (nextPrice === undefined) {
      return item.direction === 'flat' ? item : { ...item, direction: 'flat' }
    }

    return {
      ...item,
      price: nextPrice,
      updatedAt: batch.updatedAt,
      direction: getDirection(item.price, nextPrice),
    }
  })
}

/** Compares the previous and next prices to derive the UI direction marker. */
function getDirection(previousPrice: number, nextPrice: number) {
  if (nextPrice > previousPrice) {
    return 'up'
  }

  if (nextPrice < previousPrice) {
    return 'down'
  }

  return 'flat'
}
