using LivePrices.Api.Contracts;
using LivePrices.Api.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace LivePrices.Api.Services;

/// <summary>
/// Produces one simulated price tick per second and broadcasts it over SignalR.
/// </summary>
public sealed class PriceUpdateWorker : BackgroundService
{
    private static readonly TimeSpan UpdatePeriod = TimeSpan.FromSeconds(1);
    private readonly IPriceStore _priceStore;
    private readonly IHubContext<PriceHub, IPriceClient> _hubContext;
    private readonly ILogger<PriceUpdateWorker> _logger;

    /// <summary>
    /// Creates the worker with the shared store, hub context, and logger.
    /// </summary>
    public PriceUpdateWorker(
        IPriceStore priceStore,
        IHubContext<PriceHub, IPriceClient> hubContext,
        ILogger<PriceUpdateWorker> logger)
    {
        _priceStore = priceStore;
        _hubContext = hubContext;
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(UpdatePeriod);

        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                var updatedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                var updates = _priceStore.UpdatePrices(updatedAt);
                var ids = new int[updates.Count];
                var prices = new double[updates.Count];

                for (var index = 0; index < updates.Count; index++)
                {
                    ids[index] = updates[index].Id;
                    prices[index] = updates[index].Price;
                }

                var batch = new PriceUpdateBatch(updatedAt, ids, prices);

                await _hubContext.Clients.All.ReceivePriceUpdates(batch);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            _logger.LogInformation("Price update worker stopped.");
        }
    }
}
