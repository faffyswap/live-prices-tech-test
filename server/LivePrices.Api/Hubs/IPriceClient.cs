using LivePrices.Api.Contracts;

namespace LivePrices.Api.Hubs;

/// <summary>
/// Client contract for the typed SignalR hub.
/// </summary>
public interface IPriceClient
{
    /// <summary>
    /// Receives one compact batch containing the ids and prices changed this tick.
    /// </summary>
    Task ReceivePriceUpdates(PriceUpdateBatch batch);
}
