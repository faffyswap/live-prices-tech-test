using LivePrices.Api.Contracts;

namespace LivePrices.Api.Services;

/// <summary>
/// Thread-safe in-memory price feed used by both the REST snapshot and worker.
/// </summary>
public sealed class InMemoryPriceStore : IPriceStore
{
    private static readonly string[] Names =
    {
        "Northwind Copper",
        "Contoso Solar",
        "Fabrikam Cloud",
        "Adventure Steel",
        "Tailspin Foods",
        "Proseware Energy",
        "Alpine Retail",
        "Blue Yonder Freight",
        "Coho Finance",
        "Datum Robotics"
    };

    private readonly object _lock = new();
    private readonly Random _random = new();
    private readonly List<PriceItem> _items;

    /// <summary>
    /// Seeds the exercise's fixed set of ten display items.
    /// </summary>
    public InMemoryPriceStore()
    {
        var seededAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

        _items = Names
            .Select((name, index) => new PriceItem(
                Id: index + 1,
                Name: name,
                Price: 100 + (index * 7.5),
                UpdatedAt: seededAt))
            .ToList();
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
}
