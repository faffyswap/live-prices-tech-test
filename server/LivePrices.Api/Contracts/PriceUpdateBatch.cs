namespace LivePrices.Api.Contracts;

/// <summary>
/// One SignalR push per tick. All items were updated at the same instant, so the
/// timestamp is carried once here instead of once per item. <paramref name="Ids"/>
/// and <paramref name="Prices"/> are parallel arrays containing only items whose
/// price actually changed this tick; both may be empty.
/// </summary>
/// <param name="UpdatedAt">Unix time in milliseconds (UTC) for every changed item.</param>
/// <param name="Ids">Item ids whose price changed this tick.</param>
/// <param name="Prices">Prices aligned by index with <paramref name="Ids"/>.</param>
public sealed record PriceUpdateBatch(
    long UpdatedAt,
    IReadOnlyList<int> Ids,
    IReadOnlyList<double> Prices);
