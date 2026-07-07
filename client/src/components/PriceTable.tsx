import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from 'react'
import type { Direction, PriceRow } from '../domain/price'

type PriceTableProps = {
  items: readonly PriceRow[]
}

const COLUMN_COUNT = 5
const DEFAULT_ROW_HEIGHT = 58
const DEFAULT_VIEWPORT_HEIGHT = 520
const OVERSCAN_ROWS = 5

const priceFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const timestampFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

const directionLabels: Record<Direction, string> = {
  up: 'Up',
  down: 'Down',
  flat: 'Flat',
}

/** Renders ordered price rows with direction labels and a bounded viewport. */
export function PriceTable({ items }: PriceTableProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [rowHeight, setRowHeight] = useState(DEFAULT_ROW_HEIGHT)
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT)

  useEffect(() => {
    const wrapper = wrapperRef.current

    if (!wrapper) {
      return
    }

    const measure = () => {
      const measuredRowHeight = Number.parseFloat(
        getComputedStyle(wrapper).getPropertyValue('--price-row-height'),
      )

      setRowHeight(
        Number.isFinite(measuredRowHeight) && measuredRowHeight > 0
          ? measuredRowHeight
          : DEFAULT_ROW_HEIGHT,
      )
      setViewportHeight(wrapper.clientHeight || DEFAULT_VIEWPORT_HEIGHT)
    }

    measure()

    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(wrapper)
    window.addEventListener('resize', measure)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const handleScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop)
  }, [])

  const startIndex = Math.max(
    0,
    Math.min(items.length, Math.floor(scrollTop / rowHeight) - OVERSCAN_ROWS),
  )
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + OVERSCAN_ROWS * 2
  const endIndex = Math.min(items.length, startIndex + visibleCount)
  const visibleItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [endIndex, items, startIndex],
  )
  const topSpacerHeight = startIndex * rowHeight
  const bottomSpacerHeight = (items.length - endIndex) * rowHeight

  return (
    <div className="table-wrap" onScroll={handleScroll} ref={wrapperRef}>
      <table className="price-table">
        <caption>Live price list</caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Name</th>
            <th scope="col" className="numeric">
              Price
            </th>
            <th scope="col">Updated at</th>
            <th scope="col">Direction</th>
          </tr>
        </thead>
        <tbody>
          {topSpacerHeight > 0 ? (
            <tr className="virtual-spacer" style={{ height: topSpacerHeight }} aria-hidden="true">
              <td colSpan={COLUMN_COUNT} />
            </tr>
          ) : null}
          {visibleItems.map((item) => (
            <tr key={item.id}>
              <td data-label="ID">{item.id}</td>
              <th scope="row" data-label="Name">
                {item.name}
              </th>
              <td data-label="Price" className="numeric">
                {priceFormatter.format(item.price)}
              </td>
              <td data-label="Updated at">{formatTimestamp(item.updatedAt)}</td>
              <td data-label="Direction">
                <span className={`direction direction-${item.direction}`}>
                  {directionLabels[item.direction]}
                </span>
              </td>
            </tr>
          ))}
          {bottomSpacerHeight > 0 ? (
            <tr
              className="virtual-spacer"
              style={{ height: bottomSpacerHeight }}
              aria-hidden="true"
            >
              <td colSpan={COLUMN_COUNT} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}

/** Formats a Unix-ms timestamp for display in the user's locale. */
function formatTimestamp(value: number): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unknown'
  }

  return timestampFormatter.format(date)
}
