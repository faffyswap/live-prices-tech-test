using LivePrices.Api.Hubs;
using LivePrices.Api.Services;

const string ViteCorsPolicy = "ViteDevelopment";

var builder = WebApplication.CreateBuilder(args);

// Register the in-memory feed, typed SignalR hub, and one-second update loop.
builder.Services.AddSingleton<IPriceStore, InMemoryPriceStore>();
builder.Services.AddSignalR();
builder.Services.AddHostedService<PriceUpdateWorker>();

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddCors(options =>
    {
        options.AddPolicy(ViteCorsPolicy, policy =>
        {
            policy
                .WithOrigins("http://localhost:5173")
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
    });
}

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseCors(ViteCorsPolicy);
}

app.MapGet("/api/items", (IPriceStore priceStore) => Results.Ok(priceStore.GetSnapshot()));
app.MapHub<PriceHub>("/hubs/prices");

app.Run();
