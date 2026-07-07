using Microsoft.AspNetCore.SignalR;

namespace LivePrices.Api.Hubs;

/// <summary>
/// SignalR hub used by the API to push live price batches to connected clients.
/// </summary>
public sealed class PriceHub : Hub<IPriceClient>
{
}
