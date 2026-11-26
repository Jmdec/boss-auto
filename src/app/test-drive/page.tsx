"use client";

import { useEffect, useMemo, useState } from "react";
import {
    CalendarCheck,
    CarFront,
    ChevronLeft,
    ChevronRight,
    Fuel,
    Gauge,
    MapPin,
    Search,
    SlidersHorizontal,
    X,
} from "lucide-react";

import Footer from "@/components/layout/footer";
import Navbar from "@/components/layout/navbar";
import TestDriveDialog from "@/components/test-drive-dialog";
import {
    fetchVehicles,
    hasPrice,
    isAbortError,
    MEDIA_BASE_URL,
    resolveMediaUrl,
    type ApiError,
    type Vehicle,
} from "@/lib/api";

const TEST_DRIVE_PREFILL_KEY = "test-drive-checkout-prefill";
const VEHICLES_PER_PAGE = 6;

type TestDrivePrefill = {
    full_name?: string;
    email?: string;
    phone?: string;
};

const focusRing =
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

function Skeleton({ className = "" }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-md bg-white/10 ${className}`}
        />
    );
}

/** Mirrors the real vehicle card so the layout doesn't jump when data loads. */
function VehicleCardSkeleton() {
    return (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#071A38]">
            <Skeleton className="h-52 w-full !rounded-none" />
            <div className="p-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-6 w-3/4" />
                <Skeleton className="mt-3 h-4 w-28" />
                <Skeleton className="mt-5 h-11 w-full !rounded-xl" />
            </div>
        </div>
    );
}

function VehicleGridSkeleton({ count = 6 }: { count?: number }) {
    return (
        <div
            role="status"
            aria-busy="true"
            aria-label="Loading available vehicles"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
            {Array.from({ length: count }).map((_, i) => (
                <VehicleCardSkeleton key={i} />
            ))}
            <span className="sr-only">Loading available vehicles...</span>
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function TestDrivePage() {
    const [vehicles, setVehicles] = useState<Vehicle[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
    const [detailsVehicle, setDetailsVehicle] = useState<Vehicle | null>(null);
    const [prefill, setPrefill] = useState<TestDrivePrefill>();
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [priceFilter, setPriceFilter] = useState<"all" | "priced" | "contact">("all");
    const [page, setPage] = useState(1);

    // Contact details saved by checkout, used to prefill the booking form.
    useEffect(() => {
        try {
            const saved = sessionStorage.getItem(TEST_DRIVE_PREFILL_KEY);
            sessionStorage.removeItem(TEST_DRIVE_PREFILL_KEY);
            if (!saved) return;

            const parsed: unknown = JSON.parse(saved);
            if (typeof parsed !== "object" || parsed === null) return;

            const details = parsed as Record<string, unknown>;
            setPrefill({
                full_name: typeof details.full_name === "string" ? details.full_name : "",
                email: typeof details.email === "string" ? details.email : "",
                phone: typeof details.phone === "string" ? details.phone : "",
            });
        } catch (readError) {
            console.error("Could not read checkout details for test-drive scheduling.", readError);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        fetchVehicles({ signal: controller.signal })
            .then(({ data }) => {
                const available = data.filter(
                    (vehicle) => vehicle.status === "available" && vehicle.stock > 0,
                );
                setVehicles(available);

                const requestedVehicleId = Number(
                    new URLSearchParams(window.location.search).get("vehicle_id"),
                );
                const requestedVehicle = available.find(
                    (vehicle) => vehicle.id === requestedVehicleId,
                );
                if (requestedVehicle) setSelectedVehicle(requestedVehicle);
            })
            .catch((err: unknown) => {
                if (isAbortError(err)) return;
                setError(
                    (err as ApiError).message ||
                    "We couldn't load available vehicles. Please try again.",
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!detailsVehicle) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setDetailsVehicle(null);
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [detailsVehicle]);

    const vehicleTypes = useMemo(
        () =>
            Array.from(new Set(vehicles.map((vehicle) => vehicle.type)))
                .filter(Boolean)
                .sort((a, b) => a.localeCompare(b)),
        [vehicles],
    );

    const filteredVehicles = useMemo(() => {
        const query = search.trim().toLowerCase();
        return vehicles.filter((vehicle) => {
            const matchesSearch =
                !query ||
                [vehicle.name, vehicle.year, vehicle.type, vehicle.location]
                    .filter(Boolean)
                    .some((value) => value.toLowerCase().includes(query));
            const matchesType =
                typeFilter === "all" || vehicle.type === typeFilter;
            const matchesPrice =
                priceFilter === "all" ||
                (priceFilter === "priced" && hasPrice(vehicle)) ||
                (priceFilter === "contact" && !hasPrice(vehicle));

            return matchesSearch && matchesType && matchesPrice;
        });
    }, [vehicles, search, typeFilter, priceFilter]);

    const pageCount = Math.max(
        1,
        Math.ceil(filteredVehicles.length / VEHICLES_PER_PAGE),
    );
    const paginatedVehicles = filteredVehicles.slice(
        (page - 1) * VEHICLES_PER_PAGE,
        page * VEHICLES_PER_PAGE,
    );

    return (
        <>
            <Navbar />
            <main className="min-h-screen bg-[#030B1C] text-white">
                <section className="relative overflow-hidden border-b border-[#FF4D5A]/15 bg-[#030B1C]">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_90%_at_65%_0%,rgba(255,77,90,0.16),transparent_70%)]"
                    />
                    <div className="relative mx-auto flex max-w-7xl flex-col gap-8 px-4 py-14 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-20">
                        <div className="max-w-3xl">
                            <div className="mb-5 flex items-center gap-3">
                                <span className="h-px w-10 bg-[#FF4D5A]" />
                                <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#FF5C68]">
                                    Experience your next car
                                </span>
                            </div>
                            <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                                Get behind the wheel of your{" "}
                                <span className="text-[#FF5C68]">
                                    next car.
                                </span>
                            </h1>
                            <p className="mt-5 max-w-2xl text-base leading-7 text-white/75 sm:text-lg">
                                Choose an available vehicle and request a test drive at
                                a time that works for you. Our team will contact you to
                                confirm your booking.
                            </p>
                        </div>

                        <div className="flex w-full items-center gap-5 rounded-2xl border border-white/10 bg-[#08193B] p-5 sm:p-6 lg:w-80 lg:shrink-0">
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#FF4D5A]/30 bg-[#FF4D5A]/10 text-[#FF4D5A]">
                                <CalendarCheck size={26} />
                            </span>
                            <div>
                                <p className="text-4xl font-black leading-none text-white">
                                    {loading || error ? "--" : vehicles.length}
                                </p>
                                <p className="mt-2 text-sm font-medium text-white/65">
                                    vehicle{vehicles.length === 1 ? "" : "s"} ready to book
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="bg-[#061532]">
                    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
                        {loading ? (
                            <>
                                <div
                                    aria-hidden="true"
                                    className="mb-6 grid animate-pulse gap-3 rounded-2xl border border-white/10 bg-[#071A38] p-4 md:grid-cols-[minmax(0,1fr)_220px_220px]"
                                >
                                    <Skeleton className="h-12 w-full rounded-xl" />
                                    <Skeleton className="h-12 w-full rounded-xl" />
                                    <Skeleton className="h-12 w-full rounded-xl" />
                                </div>
                                <VehicleGridSkeleton />
                            </>
                        ) : error ? (
                            <div
                                role="alert"
                                className="mx-auto max-w-xl rounded-2xl border border-[#D41F2D]/30 bg-[#071A38] p-6 text-center text-sm text-[#FF5C68]"
                            >
                                {error}
                            </div>
                        ) : vehicles.length === 0 ? (
                            <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#071A38] p-8 text-center">
                                <CarFront className="mx-auto text-zinc-500" size={30} />
                                <p className="mt-3 font-semibold">No vehicles available</p>
                                <p className="mt-1 text-sm text-zinc-400">
                                    Please check back soon or contact our team for assistance.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="mb-5 grid gap-3 rounded-2xl border border-white/10 bg-[#071A38] p-4 md:grid-cols-[minmax(0,1fr)_220px_220px] md:items-end">
                                    <label className="block">
                                        <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                                            <Search size={14} /> Search vehicles
                                        </span>
                                        <input
                                            type="search"
                                            value={search}
                                            onChange={(event) => {
                                                setSearch(event.target.value);
                                                setPage(1);
                                            }}
                                            placeholder="Name, year, type or location"
                                            aria-label="Search available test-drive vehicles"
                                            className="h-12 w-full rounded-xl border border-white/10 bg-[#030B1C] px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-[#D41F2D]"
                                        />
                                    </label>

                                    <label className="block">
                                        <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                                            <SlidersHorizontal size={14} /> Vehicle type
                                        </span>
                                        <select
                                            value={typeFilter}
                                            onChange={(event) => {
                                                setTypeFilter(event.target.value);
                                                setPage(1);
                                            }}
                                            aria-label="Filter by vehicle type"
                                            className="h-12 w-full rounded-xl border border-white/10 bg-[#030B1C] px-4 text-sm text-white outline-none focus:border-[#D41F2D]"
                                        >
                                            <option value="all">All types</option>
                                            {vehicleTypes.map((type) => (
                                                <option key={type} value={type}>
                                                    {type}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="block">
                                        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                                            Price
                                        </span>
                                        <select
                                            value={priceFilter}
                                            onChange={(event) => {
                                                setPriceFilter(event.target.value as typeof priceFilter);
                                                setPage(1);
                                            }}
                                            aria-label="Filter by price availability"
                                            className="h-12 w-full rounded-xl border border-white/10 bg-[#030B1C] px-4 text-sm text-white outline-none focus:border-[#D41F2D]"
                                        >
                                            <option value="all">All prices</option>
                                            <option value="priced">Price listed</option>
                                            <option value="contact">Contact for pricing</option>
                                        </select>
                                    </label>
                                </div>

                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                                    <p aria-live="polite">
                                        {filteredVehicles.length === 0
                                            ? "No vehicles match your search or filters."
                                            : `Showing ${(page - 1) * VEHICLES_PER_PAGE + 1}–${Math.min(
                                                page * VEHICLES_PER_PAGE,
                                                filteredVehicles.length,
                                            )} of ${filteredVehicles.length} vehicles`}
                                    </p>
                                    {(search || typeFilter !== "all" || priceFilter !== "all") && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearch("");
                                                setTypeFilter("all");
                                                setPriceFilter("all");
                                                setPage(1);
                                            }}
                                            className="font-semibold text-[#FF5C68] hover:text-white"
                                        >
                                            Clear filters
                                        </button>
                                    )}
                                </div>

                                {paginatedVehicles.length === 0 ? (
                                    <div className="rounded-2xl border border-white/10 bg-[#071A38] p-8 text-center">
                                        <CarFront className="mx-auto text-zinc-500" size={30} />
                                        <p className="mt-3 font-semibold">No matching vehicles</p>
                                        <p className="mt-1 text-sm text-zinc-400">
                                            Try a different search or filter.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                        {paginatedVehicles.map((vehicle) => (
                                            <article
                                                key={vehicle.id}
                                                className="overflow-hidden rounded-2xl border border-white/10 bg-[#071A38]"
                                            >
                                                {vehicle.image ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={resolveMediaUrl(vehicle.image, MEDIA_BASE_URL)}
                                                        alt={`${vehicle.year} ${vehicle.name}`}
                                                        className="h-52 w-full bg-white/5 object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-52 items-center justify-center bg-white/5 text-zinc-500">
                                                        <CarFront size={36} />
                                                    </div>
                                                )}
                                                <div className="p-5">
                                                    <p className="text-xs font-semibold text-[#FF5C68]">
                                                        {vehicle.year} · {vehicle.type}
                                                    </p>
                                                    <h2 className="mt-1 text-lg font-bold">{vehicle.name}</h2>
                                                    <p className="mt-1 text-sm text-zinc-400">
                                                        {hasPrice(vehicle)
                                                            ? vehicle.price
                                                            : "Contact us for pricing"}
                                                    </p>

                                                    <div className="flex mt-4 gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedVehicle(vehicle);
                                                            }}
                                                            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D41F2D] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#b71926] ${focusRing}`}
                                                        >
                                                            <CalendarCheck size={17} />
                                                            Book a test drive
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDetailsVehicle(vehicle)}
                                                            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white transition-colors hover:border-[#D41F2D] hover:bg-[#D41F2D]/10 ${focusRing}`}
                                                        >
                                                            View details
                                                        </button>
                                                    </div>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                )}

                                {pageCount > 1 && (
                                    <nav
                                        aria-label="Vehicle pages"
                                        className="mt-8 flex items-center justify-between border-t border-white/10 pt-5"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setPage((current) => Math.max(1, current - 1))}
                                            disabled={page === 1}
                                            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 px-4 text-sm font-semibold text-white transition hover:border-[#D41F2D] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                                        >
                                            <ChevronLeft size={16} /> Previous
                                        </button>
                                        <p className="text-sm text-zinc-400" aria-live="polite">
                                            Page {page} of {pageCount}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPage((current) => Math.min(pageCount, current + 1))
                                            }
                                            disabled={page === pageCount}
                                            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 px-4 text-sm font-semibold text-white transition hover:border-[#D41F2D] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                                        >
                                            Next <ChevronRight size={16} />
                                        </button>
                                    </nav>
                                )}
                            </>
                        )}
                    </div>
                </section>
            </main>
            <Footer />

            {detailsVehicle && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#030B1C]/80 p-4 backdrop-blur-sm"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setDetailsVehicle(null);
                        }
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="vehicle-details-title"
                        className="relative my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-[#071A38] shadow-2xl"
                    >
                        <button
                            type="button"
                            aria-label="Close vehicle details"
                            autoFocus
                            onClick={() => setDetailsVehicle(null)}
                            className={`absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#030B1C]/80 text-white transition hover:border-[#D41F2D] ${focusRing}`}
                        >
                            <X size={18} />
                        </button>

                        {detailsVehicle.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={resolveMediaUrl(detailsVehicle.image, MEDIA_BASE_URL)}
                                alt={`${detailsVehicle.year} ${detailsVehicle.name}`}
                                className="h-56 w-full bg-white/5 object-cover sm:h-72"
                            />
                        ) : (
                            <div className="flex h-56 items-center justify-center bg-white/5 text-zinc-500 sm:h-72">
                                <CarFront size={48} />
                            </div>
                        )}

                        <div className="p-5 sm:p-7">
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF5C68]">
                                {detailsVehicle.year} · {detailsVehicle.type}
                            </p>
                            <h2
                                id="vehicle-details-title"
                                className="mt-2 text-2xl font-black text-white sm:text-3xl"
                            >
                                {detailsVehicle.name}
                            </h2>
                            <p className="mt-2 text-xl font-bold text-white">
                                {hasPrice(detailsVehicle)
                                    ? detailsVehicle.price
                                    : "Contact us for pricing"}
                            </p>
                            {detailsVehicle.description && (
                                <p className="mt-4 text-sm leading-6 text-zinc-300">
                                    {detailsVehicle.description}
                                </p>
                            )}

                            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {[
                                    { label: "Mileage", value: detailsVehicle.mileage, icon: Gauge },
                                    { label: "Fuel", value: detailsVehicle.fuel, icon: Fuel },
                                    { label: "Transmission", value: detailsVehicle.transmission },
                                    { label: "Engine", value: detailsVehicle.engine },
                                    { label: "Horsepower", value: detailsVehicle.horsepower },
                                    { label: "Location", value: detailsVehicle.location, icon: MapPin },
                                ]
                                    .filter((spec) => spec.value)
                                    .map((spec) => {
                                        const Icon = spec.icon;
                                        return (
                                            <div
                                                key={spec.label}
                                                className="rounded-xl border border-white/10 bg-[#030B1C]/60 p-3"
                                            >
                                                <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
                                                    {Icon && <Icon size={13} />}
                                                    {spec.label}
                                                </dt>
                                                <dd className="mt-1 text-sm font-semibold text-white">
                                                    {spec.value}
                                                </dd>
                                            </div>
                                        );
                                    })}
                            </dl>

                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedVehicle(detailsVehicle);
                                    setDetailsVehicle(null);
                                }}
                                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D41F2D] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#b71926] ${focusRing}`}
                            >
                                <CalendarCheck size={17} />
                                Book a test drive
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {selectedVehicle && (
                <TestDriveDialog
                    open
                    onClose={() => setSelectedVehicle(null)}
                    vehicle={{ id: selectedVehicle.id, name: selectedVehicle.name }}
                    prefill={prefill}
                />
            )}
        </>
    );
}