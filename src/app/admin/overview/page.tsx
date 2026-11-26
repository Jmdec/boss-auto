"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Car, ClipboardList, Users, Wallet } from "lucide-react";

import { fetchAdminDashboard, type DashboardData } from "@/lib/api";

function peso(value: number): string {
  return `₱${value.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
}

function displayDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminDashboard(6, { signal: controller.signal })
      .then(setData)
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load the overall overview.",
        );
      });

    return () => controller.abort();
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-[#D41F2D]/30 bg-[#D41F2D]/5 p-5 text-sm text-[#FF5C68]">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-16 animate-pulse rounded-2xl bg-[#071A38]/70" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-white/10 bg-[#071A38]/70"
            />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#071A38]/70"
            />
          ))}
        </div>
      </div>
    );
  }

  const overviewStats = [
    {
      label: "Completed sales",
      value: peso(data.stats.revenue.value),
      hint: "Revenue from completed orders",
      icon: Wallet,
    },
    {
      label: "Vehicles sold",
      value: data.stats.vehiclesSold.value.toLocaleString(),
      hint: "Completed order units",
      icon: Car,
    },
    {
      label: "Active listings",
      value: data.stats.activeListings.value.toLocaleString(),
      hint: "Vehicles currently available",
      icon: ClipboardList,
    },
    {
      label: "Customer inquiries",
      value: data.stats.newInquiries.value.toLocaleString(),
      hint: "New inquiries in selected period",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Overall overview
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            A snapshot of business performance, inventory, customer inquiries,
            and reseller/agent activity.
          </p>
        </div>
      </header>

      <section
        aria-label="Business summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {overviewStats.map(({ label, value, hint, icon: Icon }) => (
          <article
            key={label}
            className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-zinc-400">{label}</p>
                <p className="mt-2 text-2xl font-bold text-white">{value}</p>
              </div>
              <span className="rounded-xl bg-[#D41F2D]/10 p-2.5 text-[#FF5C68]">
                <Icon size={18} />
              </span>
            </div>
            <p className="mt-2 text-xs text-zinc-500">{hint}</p>
          </article>
        ))}
      </section>

      <section
        aria-label="Partner overview"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <SummaryCard
          label="Partner inquiries"
          value={data.partnerMonitoring.totals.inquiries}
          detail="Submitted by agents and resellers"
        />
        <SummaryCard
          label="Open partner inquiries"
          value={data.partnerMonitoring.totals.open_inquiries}
          detail="Awaiting resolution"
        />
        <SummaryCard
          label="Partner-reported wins"
          value={data.partnerMonitoring.totals.won_deals}
          detail="Inquiries marked won"
        />
        <SummaryCard
          label="Cars linked to wins"
          value={data.partnerMonitoring.totals.cars_sold}
          detail="Partner-reported, not verified sales"
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Recent orders
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Latest customer orders and their current status
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-medium text-[#FF5C68] hover:text-white"
            >
              All orders
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <EmptyMessage>No completed orders to show.</EmptyMessage>
          ) : (
            <div className="divide-y divide-white/5">
              {data.recent.slice(0, 6).map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {order.customer}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {order.vehicle} · {displayDate(order.date)} ·{" "}
                      <span className="capitalize">
                        {order.status.replace(/_/g, " ")}
                      </span>
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-zinc-200">
                    {peso(order.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Partner activity by account
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Inquiry load and reported outcomes
              </p>
            </div>
            <Link
              href="/admin/users"
              className="text-xs font-medium text-[#FF5C68] hover:text-white"
            >
              Manage users
            </Link>
          </div>
          {data.partnerMonitoring.partners.length === 0 ? (
            <EmptyMessage>No approved reseller or agent accounts.</EmptyMessage>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr className="border-b border-white/10">
                    <th className="py-3 pr-3 font-medium">Partner</th>
                    <th className="px-3 py-3 font-medium">Inquiries</th>
                    <th className="px-3 py-3 font-medium">Open</th>
                    <th className="py-3 pl-3 font-medium">Won</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-zinc-300">
                  {data.partnerMonitoring.partners.slice(0, 8).map((partner) => (
                    <tr key={partner.id}>
                      <td className="py-3 pr-3">
                        <span className="block font-medium text-white">
                          {partner.name}
                        </span>
                        <span className="capitalize text-zinc-500">
                          {partner.role}
                        </span>
                      </td>
                      <td className="px-3 py-3">{partner.inquiries}</td>
                      <td className="px-3 py-3">{partner.open_inquiries}</td>
                      <td className="py-3 pl-3">{partner.won_deals}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 border-t border-white/5 pt-3 text-xs text-zinc-500">
            Partner wins are self-reported inquiry statuses, not confirmed
            dealership transactions.
          </p>
        </section>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#071A38]/70 p-4">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">
        {value.toLocaleString()}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{detail}</p>
    </article>
  );
}

function EmptyMessage({ children }: { children: string }) {
  return (
    <p className="flex min-h-40 items-center justify-center text-center text-sm text-zinc-500">
      {children}
    </p>
  );
}
