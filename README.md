# Live Prices - React / .NET Tech Test

A small full-stack demo: a data-file driven live price dashboard. A .NET 8 minimal API
pushes price updates over SignalR once a second; a React + TypeScript client
renders them and shows direction (up / down / flat) without ever reordering
rows.

![alt text](image.png)

## Architecture

```
React client (:5173)
  | GET /api/items once on load
  v
ASP.NET Core 8 API (:5055)
  ^
  | SignalR /hubs/prices, one compact PriceUpdateBatch per second
  |
PeriodicTimer -> InMemoryPriceStore (data-file items, thread-safe)
```

## Stack

- **Server:** ASP.NET Core 8 minimal API, SignalR with a typed hub client
  interface, and a `BackgroundService` driven by `PeriodicTimer`.
- **Client:** React 19 + TypeScript + Vite. `@microsoft/signalr` is the only
  extra runtime dependency, and it is lazy-loaded when Subscribe is clicked.
  Styling is plain CSS with no component library.

## Running it

Prerequisites: .NET 8 SDK, Node 20+, npm.

**Server**

```bash
cd server/LivePrices.Api
dotnet run
```

Listens on `http://localhost:5055` (see `Properties/launchSettings.json`).

**Client**

```bash
cd client
npm install
npm run dev
```

Runs on `http://localhost:5173` (Vite default). The server's CORS policy is
scoped to exactly this origin in development. Override the API location with the
`VITE_API_BASE_URL` environment variable if you run the server elsewhere.

## Behaviour

- On load, the client fetches the full data-file snapshot once over REST and displays
  it before any subscription starts.
- **Subscribe** lazy-loads `@microsoft/signalr`, opens one SignalR connection,
  and registers one update handler.
- **Unsubscribe** stops that connection outright. No further frames flow in
  either direction until Subscribe is pressed again.
- Row order never changes: incoming updates are matched onto the existing array
  by `id` via `.map()`; they are never used to re-sort.
- Direction (up / down / flat) is derived client-side by comparing each incoming
  price to whatever is currently on screen, so the server never sends direction.
- Rows omitted from a tick are marked `flat`, so a previous up/down indicator
  cannot linger after a no-change tick.
- The table renders a small virtualized window plus spacer rows, so the rendering
  path stays bounded as the stock dataset grows.

## How traffic is kept to a minimum

- One REST call for the entire session: the initial snapshot. Everything after
  that is server-push, never polling.
- Each tick is one SignalR message, not one message per item.
- Update payloads only carry changed ids and prices. Names and other static
  fields are never resent.
- The per-tick timestamp is hoisted onto the batch envelope instead of being
  repeated on every row:

  ```json
  { "updatedAt": 1751870000000, "ids": [1, 2], "prices": [123.45, 98.11] }
  ```

- The live payload uses columnar JSON: parallel `ids` and `prices` arrays rather
  than `{ "id": ..., "price": ... }` objects. That removes repeated key names
  without adding another dependency.
- Timestamps travel as a Unix-ms integer rather than an ISO-8601 string, which
  is both smaller on the wire and cheaper for the client to parse.
- Unchanged items are omitted from the batch entirely. Each item has roughly a
  1-in-7 chance of a zero-movement tick; those ids simply are not included that
  second, rather than being resent with an identical price. If every item is
  unchanged, the server still sends an empty batch so the client can reset stale
  direction labels to `flat`.
- Unsubscribing fully closes the connection rather than just detaching a handler,
  so there is genuinely zero ongoing traffic while unsubscribed.

## Testability

The logic that matters is isolated behind small, focused units so it is
straightforward to test without a rendered component or a browser session:

- `applyPriceUpdates` (client): a pure reducer, `(rows, batch) => rows`.
- `parsePriceItems` / `parsePriceUpdateBatch` (client): runtime validation at
  the network boundary.
- `IPriceStore` (server): a narrow interface around snapshot reads and tick
  updates; `InMemoryPriceStore` keeps mutation thread-safe behind a lock.

Automated tests were left out to stay inside the exercise's stated time box.

## Assumptions

- Prices are simulated in-memory from `server/LivePrices.Api/Data/stocks.json`;
  there is no real upstream feed.
- A single server instance is assumed; there is no SignalR scale-out backplane.
- `double` is adequate for these simulated display prices.

## Possible future improvements (not implemented)

- Switch the SignalR wire format to MessagePack
  (`@microsoft/signalr-protocol-msgpack` + `AddMessagePackProtocol()`) for
  smaller binary frames instead of JSON text.
- Add a monotonically increasing sequence number to each batch so the client can
  detect a dropped frame and resynchronise.
- Pause the background broadcast while there are zero connected clients to save
  server-side CPU. This would not reduce network traffic because SignalR already
  sends nothing to zero connections.
- Automated tests: unit tests for `applyPriceUpdates` / `InMemoryPriceStore`,
  plus an integration test against the hub.
- Inject the random price movement generator so server-side unit tests can run
  with deterministic price sequences.
- Authentication/authorisation, persistence, observability, and CI, if this
  were headed to production.

## Verify

```bash
dotnet build          # from server/LivePrices.Api
npm run lint           # from client
npm run build          # from client
```
