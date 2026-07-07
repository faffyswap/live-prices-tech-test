namespace LivePrices.Api.Contracts;

/// <summary>
/// Full item as returned by the one-off REST snapshot.
/// </summary>
/// <param name="Id">Stable item identifier used to merge live updates.</param>
/// <param name="Name">Display name shown in the price table.</param>
/// <param name="Price">Current display price.</param>
/// <param name="UpdatedAt">Unix time in milliseconds (UTC).</param>
public sealed record PriceItem(
    int Id,
    string Name,
    double Price,
    long UpdatedAt);
