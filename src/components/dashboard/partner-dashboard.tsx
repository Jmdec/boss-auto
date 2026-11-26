"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Clock,
  Handshake,
  LoaderCircle,
  Mail,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import Footer from "@/components/layout/footer";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/context/auth-context";
import {
  isAbortError,
  MEDIA_BASE_URL,
  resolveMediaUrl,
  type Vehicle,
} from "@/lib/api";
import {
  createPartnerInquiry,
  fetchPartnerDashboard,
  fetchPartnerInquiries,
  fetchPartnerInventory,
  updatePartnerInquiryStatus,
  type PartnerActivity,
  type PartnerDashboardData,
  type PartnerInquiry,
  type PartnerInquiryStatus,
} from "@/lib/partner-api";

type PartnerRole = "reseller" | "agent";
type DashboardTab = "overview" | "inquiries" | "inventory";

const COPY = {
  reseller: {
    icon: Store,
    title: "Reseller workspace",
    intro: "Manage customer leads, track your purchases, and explore available stock.",
    activityLabel: "Partner activity",
  },
  agent: {
    icon: Handshake,
    title: "Agent workspace",
    intro: "Keep customer leads moving and browse vehicles ready to share.",
    activityLabel: "Recent activity",
  },
} as const;

export const DASHBOARD_HREF: Record<PartnerRole, string> = {
  reseller: "/reseller/dashboard",
  agent: "/agent/dashboard",
};

const STATUS_OPTIONS: PartnerInquiryStatus[] = [
  "new",
  "contacted",
  "qualified",
  "won",
  "lost",
];

const STATUS_STYLE: Record<PartnerInquiryStatus, string> = {
  new: "border-sky-300/20 bg-sky-300/10 text-sky-200",
  contacted: "border-violet-300/20 bg-violet-300/10 text-violet-200",
  qualified: "border-amber-300/20 bg-amber-300/10 text-amber-200",
  won: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
  lost: "border-zinc-300/15 bg-zinc-300/5 text-zinc-400",
};

const formatPrice = (value: number) =>
  `₱${value.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLE[status as PartnerInquiryStatus] ??
    "border-white/10 bg-white/5 text-zinc-300";

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${style}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

function LoadingPanel() {
  return (
    <div className="animate-pulse space-y-5" aria-label="Loading partner dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-32 rounded-2xl border border-white/10 bg-white/[0.03]" />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-white/10 bg-white/[0.03]" />
    </div>
  );
}

function InquiryForm({
  vehicles,
  initialVehicleId,
  onClose,
  onCreated,
}: {
  vehicles: Vehicle[];
  initialVehicleId: number | null;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await createPartnerInquiry({
        customer_name: String(form.get("customer_name") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        phone: String(form.get("phone") ?? "").trim(),
        vehicle_id: form.get("vehicle_id")
          ? Number(form.get("vehicle_id"))
          : null,
        notes: String(form.get("notes") ?? "").trim(),
      });
      await onCreated();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this inquiry.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="inquiry-dialog-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#071A38] p-5 shadow-2xl sm:rounded-3xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FF5C68]">Lead tracking</p>
            <h2 id="inquiry-dialog-title" className="mt-2 text-2xl font-black text-white">Add customer inquiry</h2>
            <p className="mt-1 text-sm text-zinc-400">Save a lead you’re following up with.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-zinc-300">
            Customer name
            <input name="customer_name" required maxLength={255} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#040E21] px-4 py-3 text-white outline-none focus:border-[#D41F2D]" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-zinc-300">
              Phone
              <input name="phone" required maxLength={50} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#040E21] px-4 py-3 text-white outline-none focus:border-[#D41F2D]" />
            </label>
            <label className="block text-sm font-medium text-zinc-300">
              Email <span className="text-zinc-500">(optional)</span>
              <input name="email" type="email" maxLength={255} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#040E21] px-4 py-3 text-white outline-none focus:border-[#D41F2D]" />
            </label>
          </div>
          <label className="block text-sm font-medium text-zinc-300">
            Vehicle of interest <span className="text-zinc-500">(optional)</span>
            <select name="vehicle_id" defaultValue={initialVehicleId ?? ""} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#040E21] px-4 py-3 text-white outline-none focus:border-[#D41F2D]">
              <option value="">Not selected</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>{vehicle.year} {vehicle.name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-zinc-300">
            Notes <span className="text-zinc-500">(optional)</span>
            <textarea name="notes" maxLength={2000} rows={3} className="mt-1.5 w-full resize-y rounded-xl border border-white/10 bg-[#040E21] px-4 py-3 text-white outline-none focus:border-[#D41F2D]" />
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} disabled={isSaving} className="rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-zinc-300 hover:bg-white/5">Cancel</button>
            <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-[#D41F2D] px-5 py-3 text-sm font-bold text-white hover:bg-[#e02b39] disabled:opacity-60">
              {isSaving && <LoaderCircle size={16} className="animate-spin" />}
              Save inquiry
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function PartnerDashboard({ role }: { role: PartnerRole }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<DashboardTab>("overview");
  const [dashboard, setDashboard] = useState<PartnerDashboardData | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [inquiryTotal, setInquiryTotal] = useState(0);
  const [inquiryPage, setInquiryPage] = useState(1);
  const [inquiryLastPage, setInquiryLastPage] = useState(1);
  const [inquirySearch, setInquirySearch] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState<PartnerInquiryStatus | "">("");
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryType, setInventoryType] = useState("");
  const [showInquiryForm, setShowInquiryForm] = useState(false);
  const [inquiryVehicleId, setInquiryVehicleId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingInquiries, setIsLoadingInquiries] = useState(true);
  const [error, setError] = useState("");
  const [inquiryError, setInquiryError] = useState("");
  const [notice, setNotice] = useState("");
  const [updatingInquiryId, setUpdatingInquiryId] = useState<number | null>(null);

  const loadMain = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError("");
    try {
      const [dashboardResponse, vehicleResponse] = await Promise.all([
        fetchPartnerDashboard({ signal }),
        fetchPartnerInventory({ signal }),
      ]);
      setDashboard(dashboardResponse.data);
      setVehicles(vehicleResponse.data ?? []);
    } catch (reason) {
      if (!isAbortError(reason)) {
        setError(reason instanceof Error ? reason.message : "Could not load your dashboard.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadInquiries = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingInquiries(true);
    setInquiryError("");
    try {
      const response = await fetchPartnerInquiries({
        page: inquiryPage,
        search: inquirySearch.trim(),
        status: inquiryStatus,
        signal,
      });
      setInquiries(response.data ?? []);
      setInquiryTotal(response.total);
      setInquiryLastPage(response.last_page);
    } catch (reason) {
      if (!isAbortError(reason)) {
        setInquiryError(reason instanceof Error ? reason.message : "Could not load inquiries.");
      }
    } finally {
      setIsLoadingInquiries(false);
    }
  }, [inquiryPage, inquirySearch, inquiryStatus]);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.role !== role) {
      const own = DASHBOARD_HREF[user.role as PartnerRole];
      router.replace(own ?? "/");
    }
  }, [isAuthLoading, user, role, router]);

  useEffect(() => {
    if (isAuthLoading || !user || user.role !== role) return;
    const controller = new AbortController();
    void loadMain(controller.signal);
    return () => controller.abort();
  }, [isAuthLoading, user, role, loadMain]);

  useEffect(() => {
    if (isAuthLoading || !user || user.role !== role) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => void loadInquiries(controller.signal), 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [isAuthLoading, user, role, loadInquiries]);

  const copy = COPY[role];
  const Icon = copy.icon;
  const availableVehicles = useMemo(
    () => vehicles.filter((vehicle) => vehicle.status === "available" && vehicle.stock > 0),
    [vehicles],
  );
  const vehicleTypes = useMemo(
    () => Array.from(new Set(availableVehicles.map((vehicle) => vehicle.type))).sort(),
    [availableVehicles],
  );
  const filteredVehicles = useMemo(() => {
    const search = inventorySearch.trim().toLowerCase();
    return availableVehicles.filter((vehicle) => {
      const matchesSearch = !search ||
        `${vehicle.name} ${vehicle.year} ${vehicle.type} ${vehicle.location}`.toLowerCase().includes(search);
      return matchesSearch && (!inventoryType || vehicle.type === inventoryType);
    });
  }, [availableVehicles, inventorySearch, inventoryType]);

  async function refreshAfterCreate() {
    await Promise.all([loadMain(), loadInquiries()]);
    setNotice("Inquiry added to your follow-up list.");
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function changeInquiryStatus(id: number, status: PartnerInquiryStatus) {
    setUpdatingInquiryId(id);
    setInquiryError("");
    try {
      await updatePartnerInquiryStatus(id, status);
      await Promise.all([loadMain(), loadInquiries()]);
      setNotice("Inquiry status updated.");
      window.setTimeout(() => setNotice(""), 3500);
    } catch (reason) {
      setInquiryError(reason instanceof Error ? reason.message : "Could not update this inquiry.");
    } finally {
      setUpdatingInquiryId(null);
    }
  }

  if (isAuthLoading || !user || user.role !== role) {
    return (
      <>
        <Navbar />
        <main className="min-h-[65vh] bg-[#040E21]" aria-label="Loading workspace">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"><LoadingPanel /></div>
        </main>
        <Footer />
      </>
    );
  }

  const tabs: { id: DashboardTab; label: string; icon: typeof Users }[] = [
    { id: "overview", label: "Overview", icon: BadgeCheck },
    { id: "inquiries", label: "Inquiries", icon: Users },
    { id: "inventory", label: "Car inventory", icon: CarFront },
  ];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#040E21] text-white">
        <div className="bg-[radial-gradient(ellipse_at_top_right,_rgba(212,31,45,0.12),_transparent_44%)]">
          <div className="mx-auto max-w-7xl px-4 pb-8 pt-9 sm:px-6 sm:pb-10 sm:pt-12 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D41F2D]/30 bg-[#D41F2D]/10 text-[#FF5C68]">
                  <Icon size={26} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#FF5C68]">{role} portal</p>
                  <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{copy.title}</h1>
                  <p className="mt-2 max-w-2xl text-sm text-zinc-400">Welcome back, {user.name.split(" ")[0]}. {copy.intro}</p>
                </div>
              </div>
            </div>

            {user.status === "pending" && (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] px-4 py-3 text-sm text-amber-100">
                <Clock size={18} className="mt-0.5 shrink-0" />
                Your application is being reviewed. Dashboard access will be available after approval.
              </div>
            )}

            <nav aria-label="Partner dashboard sections" className="mt-8 flex gap-1 overflow-x-auto border-b border-white/10">
              {tabs.map(({ id, label, icon: TabIcon }) => (
                <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${tab === id ? "border-[#D41F2D] text-white" : "border-transparent text-zinc-500 hover:text-zinc-200"}`}>
                  <TabIcon size={16} /> {label}
                  {id === "inquiries" && dashboard && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{dashboard.stats.open_inquiries}</span>}
                </button>
              ))}
            </nav>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-10">
          {notice &&
            <p role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-200">
              {notice}
            </p>
          }
          {error && (
            <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300/20 bg-red-300/10 px-4 py-3 text-sm text-red-100">
              <span>{error}</span>
              <button onClick={() => void loadMain()} className="font-bold underline underline-offset-4">Try again</button>
            </div>
          )}

          {isLoading ? <LoadingPanel /> : (
            <>
              {tab === "overview" && (
                <div className="space-y-8">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard label="Total inquiries" value={dashboard?.stats.inquiries ?? 0} icon={Users} tint="rose" caption="Customer leads you track" />
                    <StatCard label="Open follow-ups" value={dashboard?.stats.open_inquiries ?? 0} icon={Clock} tint="amber" caption="Not won or closed lost" />
                    <StatCard label="Deals won" value={dashboard?.stats.closed_deals ?? 0} icon={BadgeCheck} tint="green" caption="Marked as won" />
                    <StatCard label={role === "reseller" ? "My purchases" : "My purchases"} value={dashboard?.stats.orders ?? 0} icon={ShoppingBag} tint="blue" caption="Orders on your account" />
                  </div>

                  <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
                    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025]">
                      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6">
                        <div>
                          <h2 className="font-bold text-white">{copy.activityLabel}</h2>
                          <p className="mt-1 text-xs text-zinc-500">A timeline of leads, purchases, and requests</p>
                        </div>
                        <button onClick={() => void loadMain()} aria-label="Refresh activity" className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><ArrowRight size={17} /></button>
                      </div>
                      {dashboard?.activities.length ? (
                        <ol className="divide-y divide-white/[0.06]">
                          {dashboard.activities.map((activity) => <ActivityRow key={activity.id} activity={activity} />)}
                        </ol>
                      ) : (
                        <EmptyState icon={Clock} title="No activity yet" description="Your inquiries, purchases, and requests will appear here." />
                      )}
                    </section>

                    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">Ready to share</p>
                          <h2 className="mt-2 text-xl font-black">Available inventory</h2>
                        </div>
                        <span className="rounded-xl bg-[#D41F2D]/10 px-3 py-2 text-lg font-black text-[#FF5C68]">{availableVehicles.length}</span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-zinc-400">Browse in-stock vehicles and connect them to a customer inquiry.</p>
                      <div className="mt-5 space-y-3">
                        {availableVehicles.slice(0, 3).map((vehicle) => (
                          <Link key={vehicle.id} href={`/showroom/car/${vehicle.id}`} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#040E21]/70 p-3 transition-colors hover:border-[#D41F2D]/30">
                            <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-white/5">
                              {vehicle.image && <Image src={resolveMediaUrl(vehicle.image, MEDIA_BASE_URL)} alt="" fill sizes="64px" unoptimized className="object-cover" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{vehicle.year} {vehicle.name}</span>
                              <span className="mt-1 block text-xs text-zinc-500">{vehicle.stock} in stock</span>
                            </span>
                            <ArrowRight size={15} className="shrink-0 text-zinc-500" />
                          </Link>
                        ))}
                        {!availableVehicles.length && <p className="rounded-xl bg-white/[0.03] p-4 text-sm text-zinc-400">There are no in-stock vehicles right now.</p>}
                      </div>
                      <button onClick={() => setTab("inventory")} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#FF5C68] hover:text-white">View inventory <ArrowRight size={15} /></button>
                    </section>
                  </div>
                </div>
              )}

              {tab === "inquiries" && (
                <section>
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-black">Customer inquiries</h2>
                      <p className="mt-1 text-sm text-zinc-400">Track leads assigned to your follow-up. {inquiryTotal} total.</p>
                    </div>
                    <button onClick={() => { setInquiryVehicleId(null); setShowInquiryForm(true); }} className="inline-flex items-center gap-2 rounded-xl border border-[#D41F2D]/40 bg-[#D41F2D]/10 px-4 py-2.5 text-sm font-bold text-[#FF5C68] hover:bg-[#D41F2D]/20"><Plus size={16} /> Add inquiry</button>
                  </div>
                  <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                    <label className="relative flex-1">
                      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input value={inquirySearch} onChange={(event) => { setInquirySearch(event.target.value); setInquiryPage(1); }} placeholder="Search name, email, or phone" className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-[#D41F2D]/50" />
                    </label>
                    <select value={inquiryStatus} onChange={(event) => { setInquiryStatus(event.target.value as PartnerInquiryStatus | ""); setInquiryPage(1); }} aria-label="Filter inquiries by status" className="rounded-xl border border-white/10 bg-[#071A38] px-4 py-3 text-sm text-zinc-200 outline-none focus:border-[#D41F2D]/50">
                      <option value="">All statuses</option>
                      {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
                    </select>
                  </div>
                  {inquiryError && <p role="alert" className="mb-4 rounded-xl border border-red-300/20 bg-red-300/10 px-4 py-3 text-sm text-red-100">{inquiryError}</p>}
                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025]">
                    {isLoadingInquiries ? (
                      <div className="space-y-3 p-5" aria-label="Loading inquiries">
                        {[0, 1, 2].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-white/[0.04]" />)}
                      </div>
                    ) : inquiries.length ? (
                      <div className="divide-y divide-white/[0.06]">
                        {inquiries.map((inquiry) => (
                          <InquiryRow key={inquiry.id} inquiry={inquiry} isUpdating={updatingInquiryId === inquiry.id} onStatusChange={(status) => void changeInquiryStatus(inquiry.id, status)} />
                        ))}
                      </div>
                    ) : (
                      <EmptyState icon={Users} title="No inquiries found" description={inquirySearch || inquiryStatus ? "Try changing your search or filter." : "Add a customer inquiry to start tracking follow-ups."} />
                    )}
                  </div>
                  {inquiryLastPage > 1 && (
                    <div className="mt-4 flex items-center justify-between gap-4 text-sm text-zinc-400">
                      <span>Page {inquiryPage} of {inquiryLastPage}</span>
                      <div className="flex gap-2">
                        <button onClick={() => setInquiryPage((page) => page - 1)} disabled={inquiryPage <= 1 || isLoadingInquiries} aria-label="Previous inquiry page" className="rounded-lg border border-white/10 p-2 disabled:opacity-30"><ChevronLeft size={18} /></button>
                        <button onClick={() => setInquiryPage((page) => page + 1)} disabled={inquiryPage >= inquiryLastPage || isLoadingInquiries} aria-label="Next inquiry page" className="rounded-lg border border-white/10 p-2 disabled:opacity-30"><ChevronRight size={18} /></button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {tab === "inventory" && (
                <section>
                  <div className="mb-5">
                    <h2 className="text-2xl font-black">Available car inventory</h2>
                    <p className="mt-1 text-sm text-zinc-400">In-stock vehicles currently available to share with customers.</p>
                  </div>
                  <div className="mb-6 flex flex-col gap-3 sm:flex-row">
                    <label className="relative flex-1">
                      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input value={inventorySearch} onChange={(event) => setInventorySearch(event.target.value)} placeholder="Search make, model, year, or location" className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-[#D41F2D]/50" />
                    </label>
                    <select value={inventoryType} onChange={(event) => setInventoryType(event.target.value)} aria-label="Filter inventory by vehicle type" className="rounded-xl border border-white/10 bg-[#071A38] px-4 py-3 text-sm text-zinc-200 outline-none focus:border-[#D41F2D]/50">
                      <option value="">All vehicle types</option>
                      {vehicleTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </div>
                  {filteredVehicles.length ? (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {filteredVehicles.map((vehicle) => (
                        <article key={vehicle.id} className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025]">
                          <Link href={`/showroom/car/${vehicle.id}`} className="group relative block aspect-[16/10] bg-[#071A38]">
                            {vehicle.image ? <Image src={resolveMediaUrl(vehicle.image, MEDIA_BASE_URL)} alt={vehicle.name} fill sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" unoptimized className="object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-zinc-600"><CarFront size={42} /></div>}
                            <span className="absolute left-3 top-3 rounded-full border border-emerald-300/20 bg-[#040E21]/85 px-2.5 py-1 text-[11px] font-bold text-emerald-200">{vehicle.stock} in stock</span>
                          </Link>
                          <div className="p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">{vehicle.year} · {vehicle.type}</p>
                            <h3 className="mt-1 truncate text-lg font-bold">{vehicle.name}</h3>
                            <div className="mt-3 flex items-center justify-between gap-3">
                              <span className="text-base font-black text-[#FF5C68]">{formatPrice(vehicle.price_value)}</span>
                              <Link href={`/showroom/car/${vehicle.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white">Details <ArrowRight size={14} /></Link>
                            </div>
                            <button onClick={() => { setInquiryVehicleId(vehicle.id); setTab("inquiries"); setShowInquiryForm(true); }} className="mt-4 w-full rounded-xl border border-white/10 py-2.5 text-sm font-semibold text-zinc-300 transition-colors hover:border-[#D41F2D]/40 hover:text-white">Add customer inquiry</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon={CarFront} title="No matching vehicles" description={availableVehicles.length ? "Try another search or vehicle type." : "No available vehicles are currently in stock."} />
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
      {showInquiryForm && (
        <InquiryForm
          vehicles={availableVehicles}
          initialVehicleId={inquiryVehicleId}
          onClose={() => { setShowInquiryForm(false); setInquiryVehicleId(null); }}
          onCreated={refreshAfterCreate}
        />
      )}
    </>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tint,
  caption,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  tint: "rose" | "amber" | "green" | "blue";
  caption: string;
}) {
  const tints = {
    rose: "border-[#D41F2D]/20 bg-[#D41F2D]/10 text-[#FF5C68]",
    amber: "border-amber-300/20 bg-amber-300/10 text-amber-200",
    green: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
    blue: "border-sky-300/20 bg-sky-300/10 text-sky-200",
  };
  return (
    <article className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-zinc-500">{label}</p>
        <span className={`rounded-xl border p-2 ${tints[tint]}`}><Icon size={17} /></span>
      </div>
      <p className="mt-3 text-3xl font-black tracking-tight">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-zinc-500">{caption}</p>
    </article>
  );
}

function ActivityRow({ activity }: { activity: PartnerActivity }) {
  const Icon = activity.type === "inquiry"
    ? Users
    : activity.type === "order"
      ? ShoppingBag
      : activity.type === "test_drive"
        ? CarFront
        : Handshake;
  return (
    <li className="flex items-start gap-3 px-5 py-4 sm:px-6">
      <span className="mt-0.5 rounded-xl border border-white/10 bg-white/[0.04] p-2 text-zinc-300"><Icon size={16} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-zinc-100">{activity.title}</p>
        <p className="mt-1 truncate text-xs text-zinc-500">{activity.detail}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <StatusBadge status={activity.status} />
        <time className="text-[11px] text-zinc-600">{formatDate(activity.created_at)}</time>
      </div>
    </li>
  );
}

function InquiryRow({
  inquiry,
  isUpdating,
  onStatusChange,
}: {
  inquiry: PartnerInquiry;
  isUpdating: boolean;
  onStatusChange: (status: PartnerInquiryStatus) => void;
}) {
  return (
    <article className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-white">{inquiry.customer_name}</h3>
          <StatusBadge status={inquiry.status} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
          <a href={`tel:${inquiry.phone}`} className="inline-flex items-center gap-1.5 hover:text-white"><PhoneIcon />{inquiry.phone}</a>
          {inquiry.email && <a href={`mailto:${inquiry.email}`} className="inline-flex items-center gap-1.5 hover:text-white"><Mail size={13} />{inquiry.email}</a>}
          {inquiry.vehicle && <span className="inline-flex items-center gap-1.5"><CarFront size={13} />{inquiry.vehicle.year} {inquiry.vehicle.name}</span>}
        </div>
        {inquiry.notes && <p className="mt-2 line-clamp-2 text-sm text-zinc-500">{inquiry.notes}</p>}
        <time className="mt-2 block text-[11px] text-zinc-600">Added {formatDate(inquiry.created_at)}</time>
      </div>
      <label className="shrink-0 text-xs text-zinc-500">
        Update stage
        <span className="relative mt-1 block">
          <select value={inquiry.status} disabled={isUpdating} onChange={(event) => onStatusChange(event.target.value as PartnerInquiryStatus)} aria-label={`Update status for ${inquiry.customer_name}`} className="min-w-36 appearance-none rounded-lg border border-white/10 bg-[#040E21] px-3 py-2 pr-8 text-xs font-semibold capitalize text-zinc-200 outline-none focus:border-[#D41F2D]/50 disabled:opacity-50">
            {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          {isUpdating ? <LoaderCircle size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-zinc-500" /> : <ArrowDownRight size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />}
        </span>
      </label>
    </article>
  );
}

function PhoneIcon() {
  return <Phone size={13} aria-hidden="true" />;
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Users;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-zinc-400"><Icon size={22} /></span>
      <h3 className="font-bold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm leading-6 text-zinc-500">{description}</p>
    </div>
  );
}
