using LivePrices.Api.Contracts;

namespace LivePrices.Api.Services;

/// <summary>
/// Provides the current item snapshot and applies simulated price movements.
/// </summary>
public interface IPriceStore
{
    /// <summary>
    /// Returns the current ordered list used for the initial REST snapshot.
    /// </summary>
    IReadOnlyList<PriceItem> GetSnapshot();

    /// <summary>
    /// Advances prices for one tick and returns only items whose price changed.
    /// </summary>
    IReadOnlyList<PriceUpdateItem> UpdatePrices(long updatedAtUnixMs);
}
