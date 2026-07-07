/** Direction shown for the latest tick relative to the previous visible price. */
export type Direction = 'up' | 'down' | 'flat'

/** Full item payload returned by the one-off REST snapshot. */
export type PriceItemDto = {
  id: number
  name: string
  price: number
  /** Unix time in milliseconds (UTC). */
  updatedAt: number
}

/** One push per tick. `ids` and `prices` are parallel arrays of changed items. */
export type PriceUpdateBatch = {
  updatedAt: number
  ids: number[]
  prices: number[]
}

/** Client-side row shape that adds the latest direction indicator. */
export type PriceRow = PriceItemDto & {
  direction: Direction
}

/** Adds the UI-only direction field to a server snapshot item. */
export function toPriceRow(item: PriceItemDto): PriceRow {
  return {
    ...item,
    direction: 'flat',
  }
}

/** Validates the REST snapshot payload before the app renders it. */
export function parsePriceItems(value: unknown): PriceItemDto[] {
  if (!Array.isArray(value)) {
    throw new Error('The items response was not an array.')
  }

  return value.map(parsePriceItem)
}

/** Validates the SignalR update payload before applying it to state. */
export function parsePriceUpdateBatch(value: unknown): PriceUpdateBatch {
  const record = toRecord(value, 'price update batch')
  const updatedAt = readNumber(record, 'updatedAt')
  const ids = readNumberArray(record, 'ids')
  const prices = readNumberArray(record, 'prices')

  if (ids.length !== prices.length) {
    throw new Error('The price update batch ids and prices arrays did not match.')
  }

  return {
    updatedAt,
    ids,
    prices,
  }
}

/** Validates one item from the REST snapshot. */
function parsePriceItem(value: unknown): PriceItemDto {
  const record = toRecord(value, 'price item')
  const id = readNumber(record, 'id')
  const name = readString(record, 'name')
  const price = readNumber(record, 'price')
  const updatedAt = readNumber(record, 'updatedAt')

  return { id, name, price, updatedAt }
}

/** Narrows an unknown payload to a plain object before reading fields. */
function toRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Invalid ${label} payload.`)
  }

  return value as Record<string, unknown>
}

/** Reads a finite numeric field from a validated payload object. */
function readNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key]

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected numeric ${key}.`)
  }

  return value
}

/** Reads a finite numeric array field from a validated payload object. */
function readNumberArray(record: Record<string, unknown>, key: string): number[] {
  const value = record[key]

  if (!Array.isArray(value)) {
    throw new Error(`Expected numeric ${key} array.`)
  }

  return value.map((item, index) => {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error(`Expected numeric ${key}[${index}].`)
    }

    return item
  })
}

/** Reads a non-empty string field from a validated payload object. */
function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key]

  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Expected string ${key}.`)
  }

  return value
}
