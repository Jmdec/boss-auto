"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Car, Trash2 } from "lucide-react";
import { useMemo } from "react";

import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { useCart } from "@/context/cart-context";

const DOWNPAYMENT_RATE = 0.2;

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

const getPriceValue = (price: string): number | null => {
  const value = Number(String(price ?? "").replace(/[₱,\s]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
};

const formatPrice = (value: number) =>
  `₱${value.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-white/10 ${className}`}
    />
  );
}

function VehicleRowSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-[26px] border border-white/10 bg-[#071A38] p-4 sm:flex-row sm:items-center sm:p-5">
      <Skeleton className="h-40 w-full shrink-0 !rounded-2xl sm:h-28 sm:w-44" />
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-6 w-3/4 max-w-xs" />
        <Skeleton className="h-6 w-28" />
      </div>
      <Skeleton className="h-4 w-16 sm:self-start" />
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="rounded-[28px] border border-[#D41F2D]/20 bg-[#071A38] p-6 lg:sticky lg:top-24">
      <Skeleton className="h-6 w-40" />
      <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-5 h-10 w-full" />
      <Skeleton className="mt-6 h-12 w-full !rounded-full" />
      <Skeleton className="mt-3 h-12 w-full !rounded-full" />
    </div>
  );
}

function PageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading your reservation"
      className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start"
    >
      <div className="space-y-4">
        <VehicleRowSkeleton />
        <VehicleRowSkeleton />
        <Skeleton className="h-3 w-28" />
      </div>
      <SummarySkeleton />
      <span className="sr-only">Loading your reservation...</span>
    </div>
  );
}

export default function CartPage() {
  const { items, removeFromCart, clearCart, isHydrated } = useCart();

  const { total, pricedCount, unpricedCount } = useMemo(() => {
    let sum = 0;
    let priced = 0;
    for (const item of items) {
      const value = getPriceValue(item.price);
      if (value !== null) {
        sum += value;
        priced += 1;
      }
    }
    return {
      total: sum,
      pricedCount: priced,
      unpricedCount: items.length - priced,
    };
  }, [items]);

  const downpayment = Math.round(total * DOWNPAYMENT_RATE);
  const balance = total - downpayment;
  const count = items.length;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#071A38] text-white">
        {/* Header */}
        <section className="border-b border-[#D41F2D]/20 bg-[#040E21]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/showroom"
                className={`inline-flex items-center gap-2 rounded text-sm font-medium text-[#FF5C68] transition-colors hover:text-white ${focusRing}`}
              >
                <ArrowLeft size={16} />
                Back to showroom
              </Link>

              <div className="flex items-center gap-3">
                <span className="h-px w-10 bg-[#D41F2D]" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#FF5C68]">
                  Selected Vehicles
                </span>
              </div>
            </div>

            <h1 className="mt-4 text-4xl font-black tracking-tight text-white sm:text-5xl">
              Your Reservation
            </h1>

            {!isHydrated ? (
              <Skeleton className="mt-3.5 h-4 w-56 sm:h-5" />
            ) : (
              <p className="mt-3 text-sm text-zinc-400 sm:text-base">
                {count > 0
                  ? `${count} vehicle${count === 1 ? "" : "s"} selected for review`
                  : "No vehicles selected yet"}
              </p>
            )}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          {!isHydrated ? (
            <PageSkeleton />
          ) : count === 0 ? (
            <div className="rounded-[28px] border border-dashed border-white/15 bg-[#071A38] px-6 py-20 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D41F2D]/30 bg-[#D41F2D]/10">
                <Car className="text-[#FF5C68]" size={26} />
              </div>
              <p className="mt-6 text-xl font-semibold text-white">
                No vehicle selected
              </p>
              <p className="mt-2 text-sm text-zinc-400">
                Browse the showroom and reserve a vehicle to get started.
              </p>
              <Link
                href="/showroom"
                className={`mt-6 inline-flex items-center gap-2 rounded-full bg-[#D41F2D] px-5 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 ${focusRing}`}
              >
                Browse showroom
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
              {/* Selected vehicles */}
              <div className="space-y-4">
                <ul className="space-y-4">
                  {items.map((item) => {
                    const priced = getPriceValue(item.price) !== null;
                    return (
                      <li
                        key={item.id}
                        className="flex flex-col gap-4 rounded-[26px] border border-white/10 bg-[#071A38] p-4 transition-colors hover:border-white/20 sm:flex-row sm:items-center sm:p-5"
                      >
                        <Link
                          href={`/showroom/car/${item.id}`}
                          aria-label={`View ${item.name}`}
                          className={`relative h-40 w-full shrink-0 overflow-hidden rounded-2xl bg-[#040E21] sm:h-28 sm:w-44 ${focusRing}`}
                        >
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              unoptimized
                              sizes="176px"
                              className="object-contain p-2"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-600">
                              No image
                            </div>
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs uppercase tracking-[0.18em] text-zinc-400">
                            {item.year} • {item.type}
                          </p>
                          <Link
                            href={`/showroom/car/${item.id}`}
                            className={`mt-1 block truncate rounded text-xl font-semibold text-white transition-colors hover:text-[#5FA8E8] ${focusRing}`}
                          >
                            {item.name}
                          </Link>
                          <span className="mt-1 block text-lg font-black text-[#FF5C68]">
                            {priced ? item.price : "Contact us for pricing"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-400 transition-colors hover:bg-[#D41F2D]/10 hover:text-[#FF5C68] sm:self-center ${focusRing}`}
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {count > 1 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className={`rounded text-xs font-semibold text-zinc-500 transition-colors hover:text-[#FF5C68] ${focusRing}`}
                  >
                    Remove all vehicles
                  </button>
                )}
              </div>

              {/* Summary */}
              <aside className="rounded-[28px] border border-[#D41F2D]/20 bg-[#071A38] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] lg:sticky lg:top-24">
                <h2 className="text-lg font-bold text-white">
                  Reservation summary
                </h2>

                <dl className="mt-5 space-y-3 border-t border-white/10 pt-5 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-400">
                      Vehicle price{pricedCount > 1 ? "s" : ""}
                    </dt>
                    <dd className="font-semibold text-white">
                      {pricedCount > 0 ? formatPrice(total) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-400">
                      Downpayment ({DOWNPAYMENT_RATE * 100}%)
                    </dt>
                    <dd className="font-semibold text-[#5FA8E8]">
                      {pricedCount > 0 ? formatPrice(downpayment) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-3">
                    <dt className="text-zinc-400">Remaining balance</dt>
                    <dd className="text-lg font-black text-[#FF5C68]">
                      {pricedCount > 0 ? formatPrice(balance) : "—"}
                    </dd>
                  </div>
                </dl>

                {unpricedCount > 0 && (
                  <p className="mt-3 text-xs leading-5 text-zinc-500">
                    {unpricedCount} vehicle{unpricedCount === 1 ? "" : "s"}{" "}
                    without a listed price {unpricedCount === 1 ? "is" : "are"}{" "}
                    not included in these figures.
                  </p>
                )}

                <p className="mt-3 text-xs leading-5 text-zinc-500">
                  Final pricing is confirmed with a sales advisor. The{" "}
                  {DOWNPAYMENT_RATE * 100}% downpayment is paid at checkout to
                  secure your vehicle.
                </p>

                <Link
                  href="/checkout"
                  className={`mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#D41F2D] px-5 py-3.5 text-sm font-bold text-white transition-all hover:brightness-110 ${focusRing}`}
                >
                  Reserve now
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/showroom"
                  className={`mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition-all hover:border-[#D41F2D] hover:bg-[#D41F2D]/10 ${focusRing}`}
                >
                  Browse more vehicles
                </Link>
              </aside>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}