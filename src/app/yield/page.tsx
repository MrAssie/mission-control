"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useConvexReady } from "../providers";
import { usePolling } from "@/hooks/use-polling";
import { cn } from "@/lib/utils";

type QuoteData = {
  ticker: string;
  price: number;
  previousClose: number;
  currency: string;
  change: number;
  changePct: number;
  marketState: string;
  name: string;
  error?: string;
};

type QuotesResponse = {
  quotes: QuoteData[];
  fetchedAt: string;
};

type FilterTab = "all" | "stocks" | "etfs";

type Holding = {
  _id: string;
  ticker: string;
  yahooTicker: string;
  name: string;
  isin?: string;
  type: "stock" | "etf";
  exchange: string;
  currency: "USD" | "EUR";
  quantity: number;
  avgPrice: number;
  notes?: string;
};

const CONDITION_LABELS: Record<string, string> = {
  above: "Boven",
  below: "Onder",
  pct_change_up: "Stijging %",
  pct_change_down: "Daling %",
};

const HIDDEN_VALUE = "••••••";
const HIDDEN_PCT = "••••";

function useHiddenMode() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(localStorage.getItem("yield-hidden") === "true");
  }, []);
  function toggle() {
    const next = !hidden;
    setHidden(next);
    localStorage.setItem("yield-hidden", String(next));
  }
  return { hidden, toggle };
}

function formatCurrency(value: number, currency: string) {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(value);
}

function formatPct(value: number) {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function Masked({ value, hidden }: { value: string; hidden: boolean }) {
  return <>{hidden ? HIDDEN_VALUE : value}</>;
}

function MaskedPct({ value, hidden }: { value: string; hidden: boolean }) {
  return <>{hidden ? HIDDEN_PCT : value}</>;
}

function StatCard({ label, value, sub, color, hidden }: { label: string; value: string; sub?: string; color?: string; hidden?: boolean }) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-xl font-semibold tabular-nums", color)}>{hidden ? HIDDEN_VALUE : value}</p>
      {sub && <p className={cn("text-xs tabular-nums", color)}>{hidden ? HIDDEN_PCT : sub}</p>}
    </div>
  );
}

// --- Edit Holding Form ---

function EditHoldingForm({ holding, onClose }: { holding: Holding; onClose: () => void }) {
  const updateHolding = useMutation(api.portfolio.updateHolding);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    try {
      await updateHolding({
        id: holding._id as any,
        ticker: (fd.get("ticker") as string).toUpperCase(),
        yahooTicker: fd.get("yahooTicker") as string,
        name: fd.get("name") as string,
        isin: (fd.get("isin") as string) || undefined,
        type: fd.get("type") as "stock" | "etf",
        exchange: (fd.get("exchange") as string).toUpperCase(),
        currency: fd.get("currency") as "USD" | "EUR",
        quantity: parseFloat(fd.get("quantity") as string),
        avgPrice: parseFloat(fd.get("avgPrice") as string),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Positie bewerken — {holding.ticker}</h3>
        <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <input name="ticker" defaultValue={holding.ticker} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="yahooTicker" defaultValue={holding.yahooTicker} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="name" defaultValue={holding.name} required className="col-span-2 rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="isin" defaultValue={holding.isin ?? ""} placeholder="ISIN" className="col-span-2 rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <select name="type" defaultValue={holding.type} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          <option value="stock">Aandeel</option>
          <option value="etf">ETF</option>
        </select>
        <input name="exchange" defaultValue={holding.exchange} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <select name="currency" defaultValue={holding.currency} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          <option value="EUR">EUR</option>
          <option value="USD">USD</option>
        </select>
        <input name="quantity" type="number" step="any" defaultValue={holding.quantity} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="avgPrice" type="number" step="any" defaultValue={holding.avgPrice} required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent/50">
          Annuleren
        </button>
        <button type="submit" disabled={saving} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {saving ? "Opslaan..." : "Opslaan"}
        </button>
      </div>
    </form>
  );
}

// --- Holding Row (Desktop) ---

function HoldingRow({
  holding,
  quote,
  hidden,
  onEdit,
  onDelete,
}: {
  holding: Holding;
  quote?: QuoteData;
  hidden: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const price = quote?.price;
  const invested = holding.quantity * holding.avgPrice;
  const currentValue = price ? holding.quantity * price : null;
  const pnl = currentValue ? currentValue - invested : null;
  const pnlPct = pnl && invested > 0 ? (pnl / invested) * 100 : null;
  const dayChangePct = quote?.changePct;

  return (
    <tr className="border-b border-border/50 hover:bg-accent/30 transition-colors">
      <td className="px-3 py-2.5">
        <div>
          <p className="font-medium text-sm">{holding.ticker}</p>
          <p className="text-xs text-muted-foreground truncate max-w-[200px]">{holding.name}</p>
        </div>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-sm">
        <Masked value={String(holding.quantity)} hidden={hidden} />
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-sm">
        {price ? formatCurrency(price, quote?.currency ?? holding.currency) : (
          <span className="inline-block h-4 w-16 animate-pulse rounded bg-muted" />
        )}
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-sm">
        <Masked value={currentValue ? formatCurrency(currentValue, holding.currency) : "—"} hidden={hidden} />
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-sm">
        <Masked value={formatCurrency(holding.avgPrice, holding.currency)} hidden={hidden} />
      </td>
      <td className={cn("px-3 py-2.5 text-right tabular-nums text-sm", pnl && pnl >= 0 ? "text-emerald-400" : pnl ? "text-red-400" : "")}>
        {pnl !== null ? (
          hidden ? HIDDEN_VALUE : (
            <div>
              <span>{pnl >= 0 ? "+" : ""}{formatCurrency(pnl, holding.currency)}</span>
              <span className="text-xs ml-1">({formatPct(pnlPct!)})</span>
            </div>
          )
        ) : "—"}
      </td>
      <td className={cn("px-3 py-2.5 text-right tabular-nums text-sm", dayChangePct && dayChangePct >= 0 ? "text-emerald-400" : dayChangePct ? "text-red-400" : "")}>
        {dayChangePct !== undefined ? formatPct(dayChangePct) : "—"}
      </td>
      <td className="px-3 py-2.5 text-right">
        <div className="flex items-center justify-end gap-1">
          <button onClick={onEdit} className="text-muted-foreground hover:text-foreground transition-colors p-1" title="Bewerken">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button onClick={onDelete} className="text-muted-foreground hover:text-red-400 transition-colors p-1" title="Verwijderen">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </td>
    </tr>
  );
}

// --- Holding Card (Mobile) ---

function MobileHoldingCard({
  holding,
  quote,
  hidden,
  onEdit,
  onDelete,
}: {
  holding: Holding;
  quote?: QuoteData;
  hidden: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const price = quote?.price;
  const invested = holding.quantity * holding.avgPrice;
  const currentValue = price ? holding.quantity * price : null;
  const pnl = currentValue ? currentValue - invested : null;
  const pnlPct = pnl && invested > 0 ? (pnl / invested) * 100 : null;

  return (
    <div className="rounded-lg border bg-card p-3 space-y-2">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-medium text-sm">{holding.ticker}</p>
          <p className="text-xs text-muted-foreground">{holding.name}</p>
        </div>
        <div className="text-right">
          {price ? (
            <p className="text-sm font-medium tabular-nums">{formatCurrency(price, quote?.currency ?? holding.currency)}</p>
          ) : (
            <span className="inline-block h-4 w-16 animate-pulse rounded bg-muted" />
          )}
          {quote?.changePct !== undefined && (
            <p className={cn("text-xs tabular-nums", quote.changePct >= 0 ? "text-emerald-400" : "text-red-400")}>
              {formatPct(quote.changePct)}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span><Masked value={`${holding.quantity}x @ ${formatCurrency(holding.avgPrice, holding.currency)}`} hidden={hidden} /></span>
        {pnl !== null && (
          <span className={cn("font-medium", pnl >= 0 ? "text-emerald-400" : "text-red-400")}>
            {hidden ? HIDDEN_VALUE : `${pnl >= 0 ? "+" : ""}${formatCurrency(pnl, holding.currency)} (${formatPct(pnlPct!)})`}
          </span>
        )}
      </div>
      <div className="flex gap-3">
        <button onClick={onEdit} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
          Bewerken
        </button>
        <button onClick={onDelete} className="text-xs text-muted-foreground hover:text-red-400 transition-colors">
          Verwijderen
        </button>
      </div>
    </div>
  );
}

// --- Add Holding Form ---

function AddHoldingForm({ onClose }: { onClose: () => void }) {
  const createHolding = useMutation(api.portfolio.createHolding);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    try {
      await createHolding({
        ticker: (fd.get("ticker") as string).toUpperCase(),
        yahooTicker: fd.get("yahooTicker") as string,
        name: fd.get("name") as string,
        isin: (fd.get("isin") as string) || undefined,
        type: fd.get("type") as "stock" | "etf",
        exchange: (fd.get("exchange") as string).toUpperCase(),
        currency: fd.get("currency") as "USD" | "EUR",
        quantity: parseFloat(fd.get("quantity") as string),
        avgPrice: parseFloat(fd.get("avgPrice") as string),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Nieuwe positie</h3>
        <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <input name="ticker" placeholder="Ticker (GOOGL)" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="yahooTicker" placeholder="Yahoo ticker (GOOGL)" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="name" placeholder="Naam" required className="col-span-2 rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="isin" placeholder="ISIN (optioneel)" className="col-span-2 rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <select name="type" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          <option value="stock">Aandeel</option>
          <option value="etf">ETF</option>
        </select>
        <input name="exchange" placeholder="Beurs (NDQ)" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <select name="currency" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          <option value="EUR">EUR</option>
          <option value="USD">USD</option>
        </select>
        <input name="quantity" type="number" step="any" placeholder="Aantal" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="avgPrice" type="number" step="any" placeholder="GAK (gem. aankoopprijs)" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent/50">
          Annuleren
        </button>
        <button type="submit" disabled={saving} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {saving ? "Opslaan..." : "Toevoegen"}
        </button>
      </div>
    </form>
  );
}

// --- Alert Row ---

function AlertRow({
  alert,
  onDelete,
  onToggle,
}: {
  alert: { _id: string; ticker: string; condition: string; threshold: number; enabled: boolean; message?: string };
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border px-3 py-2">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onToggle(alert._id, !alert.enabled)}
          className={cn("h-3 w-3 rounded-full border-2 transition-colors", alert.enabled ? "bg-emerald-400 border-emerald-400" : "border-muted-foreground")}
          title={alert.enabled ? "Actief" : "Inactief"}
        />
        <div>
          <span className="text-sm font-medium">{alert.ticker}</span>
          <span className="text-xs text-muted-foreground ml-2">
            {CONDITION_LABELS[alert.condition]} {alert.threshold}
          </span>
          {alert.message && <p className="text-xs text-muted-foreground">{alert.message}</p>}
        </div>
      </div>
      <button onClick={() => onDelete(alert._id)} className="text-muted-foreground hover:text-red-400 p-1">
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// --- Add Alert Form ---

function AddAlertForm({ tickers, onClose }: { tickers: string[]; onClose: () => void }) {
  const createAlert = useMutation(api.portfolio.createAlert);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    try {
      await createAlert({
        ticker: fd.get("ticker") as string,
        condition: fd.get("condition") as "above" | "below" | "pct_change_up" | "pct_change_down",
        threshold: parseFloat(fd.get("threshold") as string),
        message: (fd.get("message") as string) || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-md border p-3 space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <select name="ticker" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          {tickers.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select name="condition" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm">
          <option value="above">Boven</option>
          <option value="below">Onder</option>
          <option value="pct_change_up">Stijging %</option>
          <option value="pct_change_down">Daling %</option>
        </select>
        <input name="threshold" type="number" step="any" placeholder="Drempel" required className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
        <input name="message" placeholder="Notitie (optioneel)" className="rounded-md border bg-background px-2.5 py-1.5 text-sm" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="text-sm text-muted-foreground">Annuleren</button>
        <button type="submit" disabled={saving} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
          {saving ? "..." : "Toevoegen"}
        </button>
      </div>
    </form>
  );
}

// --- Main Dashboard ---

function YieldDashboard() {
  const holdings = useQuery(api.portfolio.listHoldings, {});
  const stats = useQuery(api.portfolio.portfolioStats, {});
  const alerts = useQuery(api.portfolio.listAlerts, {});
  const removeHolding = useMutation(api.portfolio.removeHolding);
  const removeAlert = useMutation(api.portfolio.removeAlert);
  const updateAlert = useMutation(api.portfolio.updateAlert);
  const seedPortfolio = useMutation(api.portfolio.seedPortfolio);

  const { hidden, toggle: toggleHidden } = useHiddenMode();
  const [filter, setFilter] = useState<FilterTab>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Build tickers string for quote fetching
  const tickerString = holdings?.map((h) => h.yahooTicker).join(",") ?? "";
  const { data: quotesData, isLoading: quotesLoading, mutate: refreshQuotes } = usePolling<QuotesResponse>(
    tickerString ? `/api/yield/quotes?tickers=${encodeURIComponent(tickerString)}` : null,
    60000
  );
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    await refreshQuotes();
    setRefreshing(false);
  }

  const quoteMap = new Map<string, QuoteData>();
  quotesData?.quotes?.forEach((q) => {
    if (!("error" in q && !("price" in q))) quoteMap.set(q.ticker, q);
  });

  // Calculate portfolio totals
  let totalCurrentValue = 0;
  let totalInvested = 0;
  let totalDayChange = 0;

  holdings?.forEach((h) => {
    const q = quoteMap.get(h.yahooTicker);
    const invested = h.quantity * h.avgPrice;
    totalInvested += invested;
    if (q?.price) {
      totalCurrentValue += h.quantity * q.price;
      totalDayChange += h.quantity * q.change;
    }
  });

  const totalPnl = totalCurrentValue > 0 ? totalCurrentValue - totalInvested : 0;
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
  const dayChangePct = totalCurrentValue > 0 ? (totalDayChange / (totalCurrentValue - totalDayChange)) * 100 : 0;

  const filteredHoldings = holdings?.filter((h) => {
    if (filter === "stocks") return h.type === "stock";
    if (filter === "etfs") return h.type === "etf";
    return true;
  });

  const editingHolding = editingId ? holdings?.find((h) => h._id === editingId) : null;

  if (holdings === undefined) {
    return (
      <div className="space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (holdings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <svg className="h-12 w-12 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        <div>
          <h2 className="text-lg font-semibold">Yield — Portfolio</h2>
          <p className="text-sm text-muted-foreground mt-1">Nog geen posities. Seed je portfolio of voeg handmatig toe.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={async () => { setSeeding(true); await seedPortfolio({}); setSeeding(false); }}
            disabled={seeding}
            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {seeding ? "Laden..." : "Portfolio laden"}
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="rounded-md border px-4 py-2 text-sm hover:bg-accent/50"
          >
            Handmatig toevoegen
          </button>
        </div>
        {showAddForm && <AddHoldingForm onClose={() => setShowAddForm(false)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats header with refresh + hide toggle */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {quotesData?.fetchedAt
            ? `Koersen van ${new Date(quotesData.fetchedAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
            : quotesLoading ? "Koersen laden..." : "Koersen niet geladen"}
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleHidden}
            className="flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors"
            title={hidden ? "Bedragen tonen" : "Bedragen verbergen"}
          >
            {hidden ? (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
            {hidden ? "Tonen" : "Verbergen"}
          </button>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className={cn(
              "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors",
              refreshing && "opacity-50"
            )}
          >
            <svg className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M23 4v6h-6" /><path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            {refreshing ? "Laden..." : "Ververs"}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Geïnvesteerd"
          value={formatCurrency(totalInvested, "EUR")}
          sub={`${stats?.totalHoldings ?? 0} posities`}
          hidden={hidden}
        />
        <StatCard
          label="Huidige waarde"
          value={totalCurrentValue > 0 ? formatCurrency(totalCurrentValue, "EUR") : "—"}
          hidden={hidden}
        />
        <StatCard
          label="Totaal rendement"
          value={totalCurrentValue > 0 ? `${totalPnl >= 0 ? "+" : ""}${formatCurrency(totalPnl, "EUR")}` : "—"}
          sub={totalCurrentValue > 0 ? formatPct(totalPnlPct) : undefined}
          color={totalPnl >= 0 ? "text-emerald-400" : "text-red-400"}
          hidden={hidden}
        />
        <StatCard
          label="Dagverandering"
          value={totalDayChange !== 0 ? `${totalDayChange >= 0 ? "+" : ""}${formatCurrency(totalDayChange, "EUR")}` : "—"}
          sub={totalDayChange !== 0 ? formatPct(dayChangePct) : undefined}
          color={totalDayChange >= 0 ? "text-emerald-400" : "text-red-400"}
          hidden={hidden}
        />
      </div>

      {/* Edit form (shown above table when editing) */}
      {editingHolding && (
        <EditHoldingForm
          holding={editingHolding as Holding}
          onClose={() => setEditingId(null)}
        />
      )}

      {/* Holdings header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1">
          {(["all", "stocks", "etfs"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                filter === tab ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50"
              )}
            >
              {tab === "all" ? `Alles (${holdings.length})` : tab === "stocks" ? `Aandelen (${stats?.stockCount ?? 0})` : `ETFs (${stats?.etfCount ?? 0})`}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent/50 w-fit"
        >
          + Positie toevoegen
        </button>
      </div>

      {showAddForm && <AddHoldingForm onClose={() => setShowAddForm(false)} />}

      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto rounded-lg border">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground">Naam</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">Aantal</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">Koers</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">Waarde</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">GAK</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">W/V</th>
              <th className="px-3 py-2 text-xs font-medium text-muted-foreground text-right">Dag</th>
              <th className="px-3 py-2 w-16" />
            </tr>
          </thead>
          <tbody>
            {filteredHoldings?.map((h) => (
              <HoldingRow
                key={h._id}
                holding={h as Holding}
                quote={quoteMap.get(h.yahooTicker)}
                hidden={hidden}
                onEdit={() => setEditingId(h._id)}
                onDelete={() => removeHolding({ id: h._id as any })}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="sm:hidden space-y-2">
        {filteredHoldings?.map((h) => (
          <MobileHoldingCard
            key={h._id}
            holding={h as Holding}
            quote={quoteMap.get(h.yahooTicker)}
            hidden={hidden}
            onEdit={() => setEditingId(h._id)}
            onDelete={() => removeHolding({ id: h._id as any })}
          />
        ))}
      </div>

      {/* Alerts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">Alerts</h2>
          <button
            onClick={() => setShowAlertForm(!showAlertForm)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            + Alert
          </button>
        </div>
        {showAlertForm && (
          <AddAlertForm
            tickers={holdings.map((h) => h.ticker)}
            onClose={() => setShowAlertForm(false)}
          />
        )}
        {alerts && alerts.length > 0 ? (
          <div className="space-y-1.5">
            {alerts.map((a) => (
              <AlertRow
                key={a._id}
                alert={a as typeof a & { _id: string }}
                onDelete={(id) => removeAlert({ id: id as any })}
                onToggle={(id, enabled) => updateAlert({ id: id as any, enabled })}
              />
            ))}
          </div>
        ) : !showAlertForm ? (
          <p className="text-xs text-muted-foreground">Geen alerts ingesteld</p>
        ) : null}
      </div>
    </div>
  );
}

function FallbackPage() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="text-center space-y-2">
        <svg className="h-10 w-10 mx-auto text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        <p className="text-sm text-muted-foreground">Convex niet verbonden</p>
      </div>
    </div>
  );
}

export default function YieldPage() {
  const convexReady = useConvexReady();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Yield</h1>
        <p className="text-sm text-muted-foreground">Portfolio overzicht & markt monitoring</p>
      </div>
      {convexReady ? <YieldDashboard /> : <FallbackPage />}
    </div>
  );
}
