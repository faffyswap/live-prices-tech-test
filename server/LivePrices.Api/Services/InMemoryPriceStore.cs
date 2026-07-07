using System.Text.Json;
using LivePrices.Api.Contracts;

namespace LivePrices.Api.Services;

/// <summary>
/// Thread-safe in-memory price feed used by both the REST snapshot and worker.
/// </summary>
public sealed class InMemoryPriceStore : IPriceStore
{
    private const string SeedFileName = "stocks.json";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly object _lock = new();
    private readonly Random _random = new();
    private readonly List<PriceItem> _items;

    /// <summary>
    /// Seeds the display items from the generated stock fixture.
    /// </summary>
    public InMemoryPriceStore(IHostEnvironment environment)
    {
        var seededAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

        _items = LoadSeedItems(environment.ContentRootPath, seededAt);
    }

    /// <inheritdoc />
    public IReadOnlyList<PriceItem> GetSnapshot()
    {
        lock (_lock)
        {
            return _items.ToArray();
        }
    }

    /// <inheritdoc />
    public IReadOnlyList<PriceUpdateItem> UpdatePrices(long updatedAtUnixMs)
    {
        lock (_lock)
        {
            var updates = new List<PriceUpdateItem>(_items.Count);

            for (var index = 0; index < _items.Count; index++)
            {
                var item = _items[index];
                var nextPrice = RoundPrice(Math.Max(0.01, item.Price + GenerateMovement()));

                if (nextPrice == item.Price)
                {
                    // No real change this tick: skip it entirely rather than
                    // resending an identical price, and leave UpdatedAt as the
                    // last time this item's price actually moved.
                    continue;
                }

                _items[index] = item with
                {
                    Price = nextPrice,
                    UpdatedAt = updatedAtUnixMs
                };

                updates.Add(new PriceUpdateItem(item.Id, nextPrice));
            }

            return updates;
        }
    }

    /// <summary>
    /// Generates a small random movement, including zero for no-change ticks.
    /// </summary>
    private double GenerateMovement()
    {
        return _random.Next(-3, 4) * 0.15;
    }

    /// <summary>
    /// Rounds simulated prices to standard display precision.
    /// </summary>
    private static double RoundPrice(double price)
    {
        return Math.Round(price, 2, MidpointRounding.AwayFromZero);
    }

    /// <summary>
    /// Loads, validates, and timestamps the JSON seed data used to initialise the live store.
    /// </summary>
    private static List<PriceItem> LoadSeedItems(string contentRootPath, long seededAt)
    {
        var seedFilePath = GetSeedFilePath(contentRootPath);

        using var seedStream = File.OpenRead(seedFilePath);
        var seedItems = JsonSerializer.Deserialize<List<SeedPriceItem>>(seedStream, JsonOptions);

        if (seedItems is null || seedItems.Count == 0)
        {
            throw new InvalidOperationException($"Stock seed file '{seedFilePath}' did not contain any items.");
        }

        var seenIds = new HashSet<int>();

        // Validate while projecting so malformed fixture data fails startup
        // before the API can serve a partial or inconsistent feed.
        return seedItems.Select(seed =>
        {
            if (seed.Id <= 0)
            {
                throw new InvalidOperationException($"Stock seed file '{seedFilePath}' contains an invalid id.");
            }

            if (!seenIds.Add(seed.Id))
            {
                throw new InvalidOperationException($"Stock seed file '{seedFilePath}' contains duplicate id {seed.Id}.");
            }

            if (string.IsNullOrWhiteSpace(seed.Name))
            {
                throw new InvalidOperationException($"Stock seed file '{seedFilePath}' contains a blank name for id {seed.Id}.");
            }

            if (!double.IsFinite(seed.Price) || seed.Price <= 0)
            {
                throw new InvalidOperationException($"Stock seed file '{seedFilePath}' contains an invalid price for id {seed.Id}.");
            }

            return new PriceItem(
                Id: seed.Id,
                Name: seed.Name,
                Price: RoundPrice(seed.Price),
                UpdatedAt: seededAt);
        }).ToList();
    }

    private static string GetSeedFilePath(string contentRootPath)
    {
        var contentRootSeedFilePath = Path.Combine(contentRootPath, "Data", SeedFileName);

        if (File.Exists(contentRootSeedFilePath))
        {
            return contentRootSeedFilePath;
        }

        return Path.Combine(AppContext.BaseDirectory, "Data", SeedFileName);
    }

    private sealed record SeedPriceItem(int Id, string Name, double Price);
}
