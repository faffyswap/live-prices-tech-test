import { parsePriceItems, toPriceRow, type PriceRow } from '../domain/price'

/** Base URL shared by the REST snapshot and SignalR hub clients. */
export const API_BASE_URL = getApiBaseUrl()

let initialItemsRequest: Promise<PriceRow[]> | null = null

/** Loads the initial 10-row snapshot once and reuses it during the session. */
export function fetchInitialItems(): Promise<PriceRow[]> {
  initialItemsRequest ??= fetchItems()

  return initialItemsRequest
}

/** Resolves the API URL from configuration while keeping path joins stable. */
function getApiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL

  if (typeof configuredUrl === 'string' && configuredUrl.trim().length > 0) {
    return configuredUrl.trim().replace(/\/+$/, '')
  }

  return 'http://localhost:5055'
}

/** Fetches and validates the initial item snapshot before it reaches the UI. */
async function fetchItems(): Promise<PriceRow[]> {
  const response = await fetch(`${API_BASE_URL}/api/items`)

  if (!response.ok) {
    throw new Error(`Failed to load items: ${response.status} ${response.statusText}`)
  }

  const parsedItems = parsePriceItems(await response.json())

  if (parsedItems.length !== 10) {
    throw new Error(`Expected 10 items, received ${parsedItems.length}.`)
  }

  return parsedItems.map(toPriceRow)
}
