"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Car,
  Clock,
  DollarSign,
  Eye,
  Globe,
  MousePointerClick,
  RotateCcw,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  Warehouse,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { fetchAdminDashboard, type DashboardData } from "@/lib/api";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const CATEGORY_COLORS = [
  "#D41F2D",
  "#FFFFFF",
  "#9CA3AF",
  "#E8404B",
  "#6B7280",
  "#8E1520",
];

const TOOLTIP_STYLE = {
  background: "#071A38",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 12,
  color: "#fff",
  fontSize: 13,
};

const STATUS_STYLES: Record<string, string> = {
  confirmed: "bg-[#D41F2D]/10 text-[#FF5C68]",
  completed: "bg-[#D41F2D]/10 text-[#FF5C68]",
  ready_for_pick_up: "bg-zinc-500/15 text-zinc-300",
  pending_verification: "bg-[#D41F2D]/10 text-[#FF5C68]",
  reserved: "bg-zinc-500/15 text-zinc-300",
  cancelled: "bg-[#D41F2D]/10 text-[#FF5C68]",
  rejected: "bg-[#D41F2D]/10 text-[#FF5C68]",
};

function statusLabel(status: string): string {
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatPeso(value: number): string {
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${Math.round(value / 1_000)}K`;
  return `₱${value}`;
}

function formatPesoFull(value: number): string {
  return `₱${value.toLocaleString("en-PH")}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}

function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

const RANGES = [3, 6, 12] as const;

export default function AdminDashboardPage() {
  const [months, setMonths] = useState<number>(6);
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchAdminDashboard(months, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "We couldn’t load the dashboard right now.",
        );
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [months, reloadKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Overview of sales, inventory, traffic, and activity.
          </p>
        </div>

        <div
          role="group"
          aria-label="Date range"
          className="flex rounded-full border border-white/10 bg-[#071A38]/70 p-1"
        >
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setMonths(range)}
              aria-pressed={months === range}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                months === range
                  ? "bg-[#D41F2D] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {range} months
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D41F2D]/30 bg-[#D41F2D]/5 p-4 text-sm text-[#FF5C68]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RotateCcw size={14} />
            Retry
          </button>
        </div>
      )}

      {!data && isLoading && <DashboardSkeleton />}

      {data && (
        <div
          className={`space-y-6 transition-opacity ${
            isLoading ? "opacity-60" : "opacity-100"
          }`}
        >
          <DashboardContent data={data} months={months} />
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Website traffic (Google Analytics)                                        */
/*  Comes from the same /admin/dashboard response (data.traffic). If Google   */
/*  is down or not connected, only this section is affected.                  */
/* -------------------------------------------------------------------------- */

type TrafficMetric = { value: number; change: number | null };

type TrafficData = {
  totals: {
    visitors: TrafficMetric;
    sessions: TrafficMetric;
    pageViews: TrafficMetric;
    avgSessionSeconds: TrafficMetric;
  };
  daily: { date: string; visitors: number; sessions: number }[];
  topPages: { path: string; views: number }[];
  sources: { name: string; sessions: number }[];
  devices: { name: string; value: number }[];
  liveUsers: number;
};

type TrafficPayload = TrafficData | { error: string } | null | undefined;
type DashboardWithTraffic = DashboardData & { traffic?: TrafficPayload };

/* Pending revenue comes from data.stats.pendingRevenue (confirmed and
   ready-for-pick-up orders that are not completed yet). */
type PendingRevenue = { value: number; count: number };
type StatsWithPending = DashboardData["stats"] & {
  pendingRevenue?: PendingRevenue;
};

function TrafficSection({
  payload,
  label,
}: {
  payload: TrafficPayload;
  label: string;
}) {
  const traffic = payload && !("error" in payload) ? payload : null;
  const error = payload && "error" in payload ? payload.error : null;

  // Not connected yet (backend has no Google credentials)
  if (!payload) {
    return (
      <section
        aria-label="Website traffic"
        className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#071A38]/70 p-4 text-sm text-zinc-400"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D41F2D]/10 text-[#FF5C68]">
          <Globe size={16} />
        </span>
        Website traffic isn’t connected yet. Add your Google Analytics
        credentials to the backend to see visitors here.
      </section>
    );
  }

  return (
    <section aria-label="Website traffic" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D41F2D]/10 text-[#FF5C68]">
            <Globe size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Website traffic
            </h2>
            <p className="text-xs text-zinc-400">{label} · Google Analytics</p>
          </div>
        </div>

        {traffic && (
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#071A38]/70 px-3 py-1.5 text-xs text-zinc-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D41F2D] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#D41F2D]" />
            </span>
            <span className="font-semibold text-white">
              {traffic.liveUsers}
            </span>{" "}
            on the site now
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-[#D41F2D]/30 bg-[#D41F2D]/5 p-4 text-sm text-[#FF5C68]">
          {error}
        </div>
      )}

      {traffic && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Visitors"
              value={traffic.totals.visitors.value.toLocaleString()}
              change={traffic.totals.visitors.change}
              icon={<Users size={18} />}
            />
            <StatCard
              label="Sessions"
              value={traffic.totals.sessions.value.toLocaleString()}
              change={traffic.totals.sessions.change}
              icon={<MousePointerClick size={18} />}
            />
            <StatCard
              label="Page views"
              value={traffic.totals.pageViews.value.toLocaleString()}
              change={traffic.totals.pageViews.change}
              icon={<Eye size={18} />}
            />
            <StatCard
              label="Avg. time on site"
              value={formatDuration(traffic.totals.avgSessionSeconds.value)}
              change={traffic.totals.avgSessionSeconds.change}
              icon={<Clock size={18} />}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ChartCard
              title="Visitors over time"
              subtitle={label}
              className="xl:col-span-2"
            >
              {traffic.daily.every((p) => p.visitors === 0) ? (
                <EmptyState message="No traffic recorded in this period yet." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart
                    data={traffic.daily}
                    margin={{ top: 4, right: 8, left: -24, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="visitorsFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#D41F2D"
                          stopOpacity={0.35}
                        />
                        <stop
                          offset="100%"
                          stopColor="#D41F2D"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#ffffff14" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#71717a"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      minTickGap={24}
                    />
                    <YAxis
                      stroke="#71717a"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend
                      verticalAlign="bottom"
                      height={28}
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name="Visitors"
                      stroke="#D41F2D"
                      strokeWidth={2}
                      fill="url(#visitorsFill)"
                    />
                    <Line
                      type="monotone"
                      dataKey="sessions"
                      name="Sessions"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Devices" subtitle="Share of sessions">
              {traffic.devices.length === 0 ? (
                <EmptyState message="No device data yet." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={traffic.devices.map((d) => ({
                        ...d,
                        name: capitalize(d.name),
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {traffic.devices.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ChartCard
              title="Top pages"
              subtitle="Most viewed"
              className="xl:col-span-2"
            >
              {traffic.topPages.length === 0 ? (
                <EmptyState message="No page views recorded yet." />
              ) : (
                <ul className="divide-y divide-white/5">
                  {traffic.topPages.map((row) => (
                    <li
                      key={row.path}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <span className="min-w-0 truncate text-white">
                        {row.path}
                      </span>
                      <span className="shrink-0 text-xs text-zinc-400">
                        <span className="font-semibold text-[#FF5C68]">
                          {row.views.toLocaleString()}
                        </span>{" "}
                        views
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </ChartCard>

            <ChartCard title="Where visitors come from" subtitle="Sessions">
              {traffic.sources.length === 0 ? (
                <EmptyState message="No source data yet." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart
                    data={traffic.sources}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#ffffff14" horizontal={false} />
                    <XAxis
                      type="number"
                      stroke="#71717a"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="#a1a1aa"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      width={100}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar
                      dataKey="sessions"
                      name="Sessions"
                      fill="#D41F2D"
                      radius={[0, 6, 6, 0]}
                      barSize={16}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

function DashboardContent({
  data,
  months,
}: {
  data: DashboardData;
  months: number;
}) {
  const { stats, cart } = data;
  const pending = (stats as StatsWithPending).pendingRevenue;
  const periodLabel = `Last ${months} months`;

  return (
    <>
      {/* Stat cards */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          pending ? "xl:grid-cols-5" : "xl:grid-cols-4"
        }`}
      >
        <StatCard
          label="Total sales"
          value={formatPeso(stats.revenue.value)}
          change={stats.revenue.change}
          icon={<DollarSign size={18} />}
          hint="Completed orders only"
        />
        {pending && (
          <StatCard
            label="Pending revenue"
            value={formatPeso(pending.value)}
            change={null}
            icon={<Clock size={18} />}
            hint={`${pending.count} ${
              pending.count === 1 ? "order" : "orders"
            } not completed yet`}
          />
        )}
        <StatCard
          label="Vehicles sold"
          value={stats.vehiclesSold.value.toLocaleString()}
          change={stats.vehiclesSold.change}
          icon={<Car size={18} />}
          hint="Completed orders only"
        />
        <StatCard
          label="Active listings"
          value={stats.activeListings.value.toLocaleString()}
          change={stats.activeListings.change}
          icon={<Warehouse size={18} />}
        />
        <StatCard
          label="New inquiries"
          value={stats.newInquiries.value.toLocaleString()}
          change={stats.newInquiries.change}
          icon={<Users size={18} />}
        />
      </div>

      {/* Website traffic (Google Analytics) */}
      <TrafficSection
        payload={(data as DashboardWithTraffic).traffic}
        label={periodLabel}
      />

      <PartnerMonitoringSection data={data.partnerMonitoring} />

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          title="Revenue & units sold"
          subtitle={`${periodLabel} · completed orders`}
          className="xl:col-span-2"
        >
          {data.revenue.every((p) => p.revenue === 0) ? (
            <EmptyState message="No completed sales in this period yet." />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={data.revenue}
                margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D41F2D" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#D41F2D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#ffffff14" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="revenue"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatPeso}
                />
                <YAxis yAxisId="units" orientation="right" hide />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => {
                    const n = typeof value === "number" ? value : Number(value);
                    return name === "revenue"
                      ? [formatPesoFull(n), "Revenue"]
                      : [String(n), "Units sold"];
                  }}
                />
                <Area
                  yAxisId="revenue"
                  type="monotone"
                  dataKey="revenue"
                  stroke="#D41F2D"
                  strokeWidth={2}
                  fill="url(#revenueFill)"
                />
                <Line
                  yAxisId="units"
                  type="monotone"
                  dataKey="unitsSold"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Inventory by category" subtitle="Available now">
          {data.categories.length === 0 ? (
            <EmptyState message="No available vehicles listed." />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.categories}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {data.categories.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Cart analytics */}
      <section aria-label="Cart analytics" className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D41F2D]/10 text-[#FF5C68]">
            <ShoppingCart size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Cart activity</h2>
            <p className="text-xs text-zinc-400">
              Last 30 days · logged-in shoppers
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
          <MiniStat label="Added to cart" value={cart.added} />
          <MiniStat label="Removed from cart" value={cart.removed} />
          <MiniStat label="Purchased" value={cart.purchased} />
          <MiniStat label="Removal rate" value={`${cart.removalRate}%`} />
          <MiniStat
            label="In carts right now"
            value={cart.inCartNow}
            className="col-span-2 xl:col-span-1"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <ChartCard
            title="Added vs removed"
            subtitle="Last 14 days"
            className="xl:col-span-2"
          >
            {cart.added === 0 && cart.removed === 0 ? (
              <EmptyState message="No cart activity recorded yet." />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={cart.daily}
                  margin={{ top: 4, right: 8, left: -24, bottom: 0 }}
                >
                  <CartesianGrid stroke="#ffffff14" vertical={false} />
                  <XAxis
                    dataKey="day"
                    stroke="#71717a"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    stroke="#71717a"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: "#ffffff08" }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={28}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }}
                  />
                  <Bar
                    dataKey="added"
                    name="Added"
                    fill="#D41F2D"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="removed"
                    name="Removed"
                    fill="#D41F2D"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard title="Most removed cars" subtitle="Added, then dropped">
            {cart.mostRemoved.length === 0 ? (
              <EmptyState message="Nothing removed from carts yet." />
            ) : (
              <ul className="divide-y divide-white/5">
                {cart.mostRemoved.map((row) => (
                  <li
                    key={row.vehicle}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 truncate text-white">
                      {row.vehicle}
                    </span>
                    <span className="shrink-0 text-xs text-zinc-400">
                      <span className="font-semibold text-[#FF5C68]">
                        {row.removed}
                      </span>{" "}
                      removed / {row.added} added
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </ChartCard>
        </div>
      </section>

      {/* Second row: top models + recent activity */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          title="Top-selling models"
          subtitle="Units sold, last 30 days · completed orders"
        >
          {data.topModels.length === 0 ? (
            <EmptyState message="No completed sales in the last 30 days." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={data.topModels}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#ffffff14" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="model"
                  stroke="#a1a1aa"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={110}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="unitsSold"
                  name="Units sold"
                  fill="#D41F2D"
                  radius={[0, 6, 6, 0]}
                  barSize={16}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-4 sm:p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Recent activity
              </h2>
              <p className="text-xs text-zinc-400">Latest orders</p>
            </div>
            <a
              href="/admin/orders"
              className="text-xs font-medium text-[#FF5C68] hover:text-[#FF5C68]"
            >
              View all
            </a>
          </div>

          {data.recent.length === 0 ? (
            <EmptyState message="No orders yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-zinc-500">
                    <th className="pb-2 pr-4 font-medium">Order</th>
                    <th className="pb-2 pr-4 font-medium">Customer</th>
                    <th className="pb-2 pr-4 font-medium">Vehicle</th>
                    <th className="pb-2 pr-4 font-medium">Amount</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-white/5 last:border-0"
                    >
                      <td className="py-2.5 pr-4 text-zinc-300">{row.id}</td>
                      <td className="py-2.5 pr-4 text-white">{row.customer}</td>
                      <td className="py-2.5 pr-4 text-zinc-400">
                        {row.vehicle}
                      </td>
                      <td className="py-2.5 pr-4 text-white">
                        {formatPesoFull(row.amount)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                            STATUS_STYLES[row.status] ??
                            "bg-zinc-500/10 text-zinc-300"
                          }`}
                        >
                          {statusLabel(row.status)}
                        </span>
                      </td>
                      <td className="py-2.5 text-zinc-400">
                        {formatDate(row.date)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small components                                                          */
/* -------------------------------------------------------------------------- */

function PartnerMonitoringSection({
  data,
}: {
  data: DashboardData["partnerMonitoring"];
}) {
  return (
    <section aria-label="Reseller and agent monitoring" className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-white">
          Reseller &amp; agent monitoring
        </h2>
        <p className="text-xs text-zinc-400">
          Inquiry activity and partner-reported wins. Won inquiries are not
          verified dealership sales.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MiniStat label="Total inquiries" value={data.totals.inquiries} />
        <MiniStat label="Open inquiries" value={data.totals.open_inquiries} />
        <MiniStat label="Won leads" value={data.totals.won_deals} />
        <MiniStat label="Cars linked to wins" value={data.totals.cars_sold} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard
          title="Partner activity"
          subtitle="Approved resellers and agents"
        >
          {data.partners.length === 0 ? (
            <EmptyState message="No approved resellers or agents yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr className="border-b border-white/10">
                    <th className="py-3 pr-3 font-medium">Partner</th>
                    <th className="px-3 py-3 font-medium">Inquiries</th>
                    <th className="px-3 py-3 font-medium">Open</th>
                    <th className="px-3 py-3 font-medium">Won leads</th>
                    <th className="py-3 pl-3 font-medium">Cars linked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-zinc-300">
                  {data.partners.map((partner) => (
                    <tr key={partner.id}>
                      <td className="py-3 pr-3">
                        <span className="block font-medium text-white">
                          {partner.name}
                        </span>
                        <span className="text-zinc-500">
                          {capitalize(partner.role)}
                        </span>
                      </td>
                      <td className="px-3 py-3">{partner.inquiries}</td>
                      <td className="px-3 py-3">{partner.open_inquiries}</td>
                      <td className="px-3 py-3">{partner.won_deals}</td>
                      <td className="py-3 pl-3">{partner.cars_sold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Recently reported wins"
          subtitle="Won inquiries with a linked vehicle"
        >
          {data.recent_sales.length === 0 ? (
            <EmptyState message="No partner-reported wins with a vehicle yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr className="border-b border-white/10">
                    <th className="py-3 pr-3 font-medium">Vehicle</th>
                    <th className="px-3 py-3 font-medium">Partner</th>
                    <th className="px-3 py-3 font-medium">Customer</th>
                    <th className="py-3 pl-3 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-zinc-300">
                  {data.recent_sales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="py-3 pr-3 font-medium text-white">
                        {sale.vehicle_name || "Vehicle unavailable"}
                      </td>
                      <td className="px-3 py-3">
                        <span className="block">{sale.partner_name}</span>
                        <span className="text-zinc-500">
                          {capitalize(sale.partner_role)}
                        </span>
                      </td>
                      <td className="px-3 py-3">{sale.customer_name}</td>
                      <td className="py-3 pl-3">
                        {formatDate(sale.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  change,
  icon,
  hint,
}: {
  label: string;
  value: string;
  change: number | null;
  icon: ReactNode;
  hint?: string;
}) {
  const trend = change !== null && change < 0 ? "down" : "up";

  return (
    <div className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
          {label}
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D41F2D]/10 text-[#FF5C68]">
          {icon}
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between">
        <span className="text-2xl font-bold text-white">{value}</span>
        {change !== null && (
          <span
            className={`flex items-center gap-1 text-xs font-semibold ${
              trend === "up" ? "text-[#FF5C68]" : "text-[#FF5C68]"
            }`}
          >
            {trend === "up" ? (
              <TrendingUp size={13} />
            ) : (
              <TrendingDown size={13} />
            )}
            {change > 0 ? "+" : ""}
            {change}%
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function MiniStat({
  label,
  value,
  className = "",
}: {
  label: string;
  value: number | string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#071A38]/70 p-4 ${className}`}
    >
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  className = "",
  children,
}: {
  title: string;
  subtitle: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#071A38]/70 p-4 sm:p-5 ${className}`}
    >
      <div className="mb-2">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="text-xs text-zinc-400">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-[180px] items-center justify-center text-center text-sm text-zinc-500">
      {message}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[104px] rounded-2xl border border-white/10 bg-[#071A38]/50"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="h-[350px] rounded-2xl border border-white/10 bg-[#071A38]/50 xl:col-span-2" />
        <div className="h-[350px] rounded-2xl border border-white/10 bg-[#071A38]/50" />
      </div>
    </div>
  );
}
