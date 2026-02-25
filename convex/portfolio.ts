import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// --- Holdings Queries ---

export const listHoldings = query({
  args: {
    type: v.optional(v.union(v.literal("stock"), v.literal("etf"))),
  },
  handler: async (ctx, args) => {
    let holdings;

    if (args.type) {
      holdings = await ctx.db
        .query("holdings")
        .withIndex("by_type", (q) => q.eq("type", args.type!))
        .collect();
    } else {
      holdings = await ctx.db.query("holdings").collect();
    }

    return holdings.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const getHolding = query({
  args: { id: v.id("holdings") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const portfolioStats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("holdings").collect();

    const stocks = all.filter((h) => h.type === "stock");
    const etfs = all.filter((h) => h.type === "etf");

    const totalInvested = all.reduce(
      (sum, h) => sum + h.quantity * h.avgPrice,
      0
    );

    const stocksInvested = stocks.reduce(
      (sum, h) => sum + h.quantity * h.avgPrice,
      0
    );

    const etfsInvested = etfs.reduce(
      (sum, h) => sum + h.quantity * h.avgPrice,
      0
    );

    return {
      totalHoldings: all.length,
      stockCount: stocks.length,
      etfCount: etfs.length,
      totalInvested,
      stocksInvested,
      etfsInvested,
      tickers: all.map((h) => h.yahooTicker),
    };
  },
});

// --- Holdings Mutations ---

export const createHolding = mutation({
  args: {
    ticker: v.string(),
    yahooTicker: v.string(),
    name: v.string(),
    isin: v.optional(v.string()),
    type: v.union(v.literal("stock"), v.literal("etf")),
    exchange: v.string(),
    currency: v.union(v.literal("USD"), v.literal("EUR")),
    quantity: v.number(),
    avgPrice: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("holdings", args);
  },
});

export const updateHolding = mutation({
  args: {
    id: v.id("holdings"),
    ticker: v.optional(v.string()),
    yahooTicker: v.optional(v.string()),
    name: v.optional(v.string()),
    isin: v.optional(v.string()),
    type: v.optional(v.union(v.literal("stock"), v.literal("etf"))),
    exchange: v.optional(v.string()),
    currency: v.optional(v.union(v.literal("USD"), v.literal("EUR"))),
    quantity: v.optional(v.number()),
    avgPrice: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Holding not found");

    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patch[key] = value;
    }
    await ctx.db.patch(id, patch);
  },
});

export const removeHolding = mutation({
  args: { id: v.id("holdings") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// --- Alerts Queries ---

export const listAlerts = query({
  args: {
    enabledOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    if (args.enabledOnly) {
      return await ctx.db
        .query("yield_alerts")
        .withIndex("by_enabled", (q) => q.eq("enabled", true))
        .collect();
    }
    return await ctx.db.query("yield_alerts").collect();
  },
});

// --- Alerts Mutations ---

export const createAlert = mutation({
  args: {
    ticker: v.string(),
    holdingId: v.optional(v.id("holdings")),
    condition: v.union(
      v.literal("above"),
      v.literal("below"),
      v.literal("pct_change_up"),
      v.literal("pct_change_down")
    ),
    threshold: v.number(),
    enabled: v.optional(v.boolean()),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("yield_alerts", {
      ...args,
      enabled: args.enabled ?? true,
    });
  },
});

export const updateAlert = mutation({
  args: {
    id: v.id("yield_alerts"),
    condition: v.optional(
      v.union(
        v.literal("above"),
        v.literal("below"),
        v.literal("pct_change_up"),
        v.literal("pct_change_down")
      )
    ),
    threshold: v.optional(v.number()),
    enabled: v.optional(v.boolean()),
    message: v.optional(v.string()),
    lastTriggered: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Alert not found");

    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patch[key] = value;
    }
    await ctx.db.patch(id, patch);
  },
});

export const removeAlert = mutation({
  args: { id: v.id("yield_alerts") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// --- Seed: insert initial portfolio ---

export const seedPortfolio = mutation({
  args: {},
  handler: async (ctx) => {
    // Check if already seeded
    const existing = await ctx.db.query("holdings").collect();
    if (existing.length > 0) return { seeded: false, message: "Portfolio already has holdings" };

    const holdings = [
      // Aandelen
      { ticker: "GOOGL", yahooTicker: "GOOGL", name: "Alphabet Inc Class A", isin: "US02079K3059", type: "stock" as const, exchange: "NDQ", currency: "USD" as const, quantity: 7, avgPrice: 214.48 },
      { ticker: "AMZN", yahooTicker: "AMZN", name: "Amazon.com Inc", isin: "US0231351067", type: "stock" as const, exchange: "NDQ", currency: "USD" as const, quantity: 2, avgPrice: 227.40 },
      { ticker: "ASML", yahooTicker: "ASML.AS", name: "ASML Holding NV", isin: "NL0010273215", type: "stock" as const, exchange: "EAM", currency: "EUR" as const, quantity: 1, avgPrice: 1152.00 },
      { ticker: "PYPL", yahooTicker: "PYPL", name: "PayPal Holdings Inc", isin: "US70450Y1038", type: "stock" as const, exchange: "NDQ", currency: "USD" as const, quantity: 8, avgPrice: 56.01 },
      { ticker: "TMC", yahooTicker: "TMC", name: "TMC the metals company Inc", isin: "CA87261Y1060", type: "stock" as const, exchange: "NDQ", currency: "USD" as const, quantity: 59, avgPrice: 8.10 },
      // ETFs
      { ticker: "IB1T", yahooTicker: "XS2940466316.SG", name: "iShares Bitcoin ETP (Stuttgart)", isin: "XS2940466316", type: "etf" as const, exchange: "TDG", currency: "EUR" as const, quantity: 21, avgPrice: 7.4339 },
      { ticker: "IB1T", yahooTicker: "IB1T.DE", name: "iShares Open End Bitcoin ETP (Xetra)", isin: "XS2940466316", type: "etf" as const, exchange: "XET", currency: "EUR" as const, quantity: 50, avgPrice: 9.375 },
      { ticker: "SXR8", yahooTicker: "SXR8.DE", name: "iShares Core S&P 500 UCITS ETF", isin: "IE00B5BMR087", type: "etf" as const, exchange: "XET", currency: "EUR" as const, quantity: 9, avgPrice: 608.96 },
      { ticker: "L0CK", yahooTicker: "L0CK.DE", name: "iShares Digital Security UCITS ETF USD (Acc)", isin: "IE00BG0J4C88", type: "etf" as const, exchange: "XET", currency: "EUR" as const, quantity: 18, avgPrice: 8.41 },
      { ticker: "QDV5", yahooTicker: "QDV5.DE", name: "iShares MSCI India UCITS ETF", isin: "IE00BZCQB185", type: "etf" as const, exchange: "TDG", currency: "EUR" as const, quantity: 20, avgPrice: 7.80 },
      { ticker: "SPYA", yahooTicker: "SPYA.DE", name: "SPDR MSCI EM Asia UCITS ETF", isin: "IE00B466KX20", type: "etf" as const, exchange: "XET", currency: "EUR" as const, quantity: 6, avgPrice: 88.32 },
      { ticker: "VDIV", yahooTicker: "VDIV.DE", name: "VanEck Developed Markets Dividend Leaders ETF", isin: "NL0011683594", type: "etf" as const, exchange: "TDG", currency: "EUR" as const, quantity: 12, avgPrice: 49.0975 },
      { ticker: "VUAA", yahooTicker: "VUAA.DE", name: "Vanguard S&P 500 UCITS ETF Acc", isin: "IE00BFMXXD54", type: "etf" as const, exchange: "XET", currency: "EUR" as const, quantity: 1, avgPrice: 101.83 },
      { ticker: "VUSA", yahooTicker: "VUSA.AS", name: "Vanguard S&P 500 UCITS ETF Dis", isin: "IE00B3XXRP09", type: "etf" as const, exchange: "TDG", currency: "EUR" as const, quantity: 4, avgPrice: 110.07 },
    ];

    for (const h of holdings) {
      await ctx.db.insert("holdings", h);
    }

    return { seeded: true, count: holdings.length };
  },
});
