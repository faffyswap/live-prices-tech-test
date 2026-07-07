namespace LivePrices.Api.Contracts;

/// <summary>
/// Internal representation of one changed item's price before the SignalR batch
/// is shaped into parallel arrays.
/// </summary>
/// <param name="Id">Stable item identifier.</param>
/// <param name="Price">New price for the item.</param>
public sealed record PriceUpdateItem(
    int Id,
    double Price);
