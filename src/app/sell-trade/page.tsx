// app/sell-trade/page.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CarFront,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Film,
  Search,
  SlidersHorizontal,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";

import Navbar from "../../components/layout/navbar";
import Footer from "../../components/layout/footer";
import CTA from "../../components/home/cta";
import {
  AuthError,
  apiFetch,
  uploadFileChunked,
  type UploadedMedia,
} from "@/lib/chunk-upload";
import {
  fetchVehicles,
  isAbortError,
  MEDIA_BASE_URL,
  resolveMediaUrl,
  type Vehicle,
} from "@/lib/api";
import {
  clearStoredFiles,
  deleteStoredFile,
  loadStoredFiles,
  storeFile,
} from "@/lib/draft-files";
import { hasAccount } from "@/lib/auth-hint";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const steps = [
  {
    title: "Tell us about your car",
    copy: "Share the make, model, mileage and condition. Add photos if you have them.",
  },
  {
    title: "Get a fair offer",
    copy: "We compare market demand, condition and dealer pricing to price your car competitively.",
  },
  {
    title: "Close with confidence",
    copy: "Choose cash, trade-in or an upgrade, and finalize with transparent paperwork.",
  },
];

const values = [
  {
    icon: ShieldCheck,
    title: "Honest guidance",
    description:
      "Clear information and no pressure. Every recommendation is based on your needs.",
  },
  {
    icon: BadgeCheck,
    title: "Quality first",
    description:
      "Every car we present is inspected, so you can move forward with confidence.",
  },
  {
    icon: Users,
    title: "Client-focused service",
    description:
      "From showroom visits to financing, our team keeps the process simple and personal.",
  },
  {
    icon: Sparkles,
    title: "Premium experience",
    description:
      "Standout vehicles and thoughtful service, from first visit to handover.",
  },
];

const TRADE_STEPS = [
  "Your car",
  "Pick a car",
  "Price breakdown",
  "Review",
];
const VEHICLES_PER_PAGE = 6;

/* ------------------------------------------------------------------ */
/* Estimate model                                                      */
/* ------------------------------------------------------------------ */

const conditionFactors: Record<string, number> = {
  Excellent: 1,
  Good: 0.82,
  Fair: 0.66,
};

const vehicleTypeFactors: Record<string, number> = {
  Sedan: 1,
  SUV: 1.15,
  Hatchback: 0.88,
  Truck: 1.2,
  Luxury: 1.2,
};

// Placeholder reference prices (PHP) for a brand-new, excellent-condition sedan.
const DEFAULT_BASE_PRICE = 900000;
const brandBasePrices: Record<string, number> = {
  suzuki: 800000,
  nissan: 900000,
  hyundai: 900000,
  kia: 900000,
  mitsubishi: 950000,
  honda: 1050000,
  toyota: 1100000,
  ford: 1100000,
  mazda: 1100000,
  isuzu: 1300000,
  subaru: 1300000,
  audi: 3000000,
  bmw: 3200000,
  lexus: 3200000,
  mercedes: 3400000,
  porsche: 6500000,
};

const getBasePrice = (brand: string) => {
  const normalized = brand.trim().toLowerCase();
  if (!normalized) return DEFAULT_BASE_PRICE;
  const match = Object.keys(brandBasePrices).find((key) =>
    normalized.includes(key),
  );
  return match ? brandBasePrices[match] : DEFAULT_BASE_PRICE;
};

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const card = "rounded-3xl border border-white/10 bg-[#0A2147]";
const labelClass = "mb-2 block text-sm font-medium text-zinc-300";
const fieldBase =
  "h-12 w-full rounded-xl border border-white/10 bg-[#071A38] px-4 text-sm text-white outline-none transition placeholder:text-zinc-600 hover:border-white/25 focus:border-[#D41F2D] focus:ring-4 focus:ring-[#D41F2D]/15";
const inputClass = fieldBase;
const selectClass = `${fieldBase} appearance-none`;
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#D41F2D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#E8404B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-white/30 hover:text-white";

/* ------------------------------------------------------------------ */
/* Upload / draft config                                               */
/* ------------------------------------------------------------------ */

// Keep in sync with UploadController::FOLDERS.
const MAX_FILES = 12;
const MAX_IMAGE = 15 * 1024 * 1024;
const MAX_VIDEO = 500 * 1024 * 1024;
const ACCEPTED = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

type FormState = {
  brand: string;
  model: string;
  year: string;
  mileage: string;
  type: string;
  condition: string;
  fullName: string;
  phone: string;
  email: string;
};

type SubmitStatus = "idle" | "submitting" | "error" | "success";
type TradeStep = 1 | 2 | 3 | 4;

type ToastState = {
  type: "success" | "error";
  title: string;
  message: string;
};

type Upload = {
  id: string;
  name: string;
  kind: "image" | "video";
  progress: number;
  error?: string;
  media?: UploadedMedia;
  file?: File;
  previewUrl?: string;
  queued?: boolean;
};

const initialForm: FormState = {
  brand: "BMW",
  model: "5 Series",
  year: "2022",
  mileage: "18500",
  type: "Sedan",
  condition: "Excellent",
  fullName: "",
  phone: "",
  email: "",
};

const DRAFT_KEY = "sell-trade-draft";
const DRAFT_TTL_MS = 6 * 60 * 60 * 1000;
const RETURN_TO = encodeURIComponent("/sell-trade");

type DraftContext = {
  mode: "sell" | "trade";
  selectedVehicleId: number | null;
  tradeStep: TradeStep;
};

function saveDraft(form: FormState, context: DraftContext) {
  try {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ form, ...context, savedAt: Date.now() }),
    );
  } catch {
    /* storage unavailable */
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

function loadDraft(): ({ form: FormState } & DraftContext) | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed?.form || Date.now() - Number(parsed.savedAt) > DRAFT_TTL_MS) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }

    const next: FormState = { ...initialForm };
    for (const key of Object.keys(initialForm) as (keyof FormState)[]) {
      if (typeof parsed.form[key] === "string") next[key] = parsed.form[key];
    }
    return {
      form: next,
      mode: parsed.mode === "trade" ? "trade" : "sell",
      selectedVehicleId:
        Number.isInteger(parsed.selectedVehicleId) &&
          parsed.selectedVehicleId > 0
          ? parsed.selectedVehicleId
          : null,
      tradeStep:
        parsed.tradeStep === 2 ||
          parsed.tradeStep === 3 ||
          parsed.tradeStep === 4
          ? parsed.tradeStep
          : 1,
    };
  } catch {
    return null;
  }
}

const peso = (n: number) => `₱${n.toLocaleString()}`;

function Field({
  label,
  required,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>
        {label}
        {required && <span className="ml-0.5 text-[#FF5C68]">*</span>}
      </span>
      {children}
    </label>
  );
}

function SectionHeading({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-white">
          {title}
        </h2>
        {hint && (
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-zinc-400">
            {hint}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  const isError = tone === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${isError
        ? "border-[#D41F2D]/40 bg-[#D41F2D]/10 text-[#FF8A93]"
        : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
        }`}
    >
      {isError ? (
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      )}
      <div>{children}</div>
    </div>
  );
}

function WizardNav({ back, next }: { back: ReactNode; next: ReactNode }) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 border-t border-white/10 pt-6 sm:flex-row sm:justify-between">
      {back}
      {next}
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${accent
        ? "border-[#D41F2D]/30 bg-[#D41F2D]/10"
        : "border-white/10 bg-[#071A38]"
        }`}
    >
      <p className="text-sm text-zinc-400">{label}</p>
      <div className="mt-2 text-2xl font-black text-white">{value}</div>
      {sub && <p className="mt-1.5 text-xs leading-5 text-zinc-400">{sub}</p>}
    </div>
  );
}

export default function SellTradePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"sell" | "trade">("sell");
  const [tradeStep, setTradeStep] = useState<TradeStep>(1);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(
    null,
  );
  const [availableVehicles, setAvailableVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehiclesError, setVehiclesError] = useState("");
  const [vehiclesReload, setVehiclesReload] = useState(0);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState("all");
  const [vehicleSort, setVehicleSort] = useState<
    "newest" | "price-low" | "price-high"
  >("newest");
  const [vehiclePage, setVehiclePage] = useState(1);
  const [form, setForm] = useState<FormState>(initialForm);
  const [draftReady, setDraftReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);

  // null = still checking, true = logged in, false = guest
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const startedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (mode !== "trade") return;

    const controller = new AbortController();
    setVehiclesLoading(true);
    setVehiclesError("");

    fetchVehicles({ signal: controller.signal })
      .then(({ data }) => {
        setAvailableVehicles(
          (data ?? []).filter(
            (vehicle) => vehicle.status === "available" && vehicle.stock > 0,
          ),
        );
        setVehiclePage(1);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setVehiclesError(
          error instanceof Error
            ? error.message
            : "Unable to load available cars. Please try again.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setVehiclesLoading(false);
      });

    return () => controller.abort();
  }, [mode, vehiclesReload]);

  const uploading = uploads.some(
    (u) => !u.media && !u.error && (!u.queued || authed === true),
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(null),
      toast.type === "success" ? 6000 : 8000,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  const showError = (message: string) => {
    setErrorMessage(message);
    setStatus("error");
    setToast({ type: "error", title: "Submission failed", message });
  };

  const checkAuth = async () => {
    try {
      const r = await apiFetch("/me");
      setAuthed(r.ok);
      return r.ok;
    } catch {
      setAuthed(false);
      return false;
    }
  };

  useEffect(() => {
    void checkAuth();
  }, []);

  useEffect(() => {
    const draft = loadDraft();
    if (draft && JSON.stringify(draft.form) !== JSON.stringify(initialForm)) {
      setForm(draft.form);
      setMode(draft.mode);
      setSelectedVehicleId(draft.selectedVehicleId);
      setTradeStep(draft.tradeStep);
      setRestored(true);
    }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    if (
      JSON.stringify(form) === JSON.stringify(initialForm) &&
      (mode === "sell" || status === "success")
    ) {
      clearDraft();
    } else {
      saveDraft(form, { mode, selectedVehicleId, tradeStep });
    }
  }, [form, draftReady, mode, selectedVehicleId, tradeStep, status]);

  const redirectToAuth = () => {
    saveDraft(form, { mode, selectedVehicleId, tradeStep });
    setStatus("idle");
    const page = hasAccount() ? "/login" : "/register";
    router.push(`${page}?redirect=${RETURN_TO}`);
  };

  const estimate = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearValue = Number(form.year) || currentYear;
    const mileageValue = Number(form.mileage) || 0;
    const basePrice = getBasePrice(form.brand);
    const age = Math.max(currentYear - yearValue, 0);
    const ageFactor = Math.max(0.45, 1 - age * 0.06);
    const mileageFactor = Math.max(0.5, 1 - mileageValue / 220000);
    const typeFactor = vehicleTypeFactors[form.type] ?? 1;
    const conditionFactor = conditionFactors[form.condition] ?? 1;

    return Math.round(
      basePrice * typeFactor * conditionFactor * ageFactor * mileageFactor,
    );
  }, [form.brand, form.year, form.mileage, form.type, form.condition]);

  const rangeLow = Math.round(estimate * 0.9);
  const rangeHigh = Math.round(estimate * 1.12);
  const selectedVehicle =
    availableVehicles.find((vehicle) => vehicle.id === selectedVehicleId) ??
    null;
  const vehicleTypes = useMemo(
    () =>
      Array.from(new Set(availableVehicles.map((vehicle) => vehicle.type)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [availableVehicles],
  );
  const filteredVehicles = useMemo(() => {
    const query = vehicleSearch.trim().toLowerCase();
    const matches = availableVehicles.filter((vehicle) => {
      const matchesSearch =
        !query ||
        [vehicle.name, vehicle.year, vehicle.type, vehicle.location]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      const matchesType =
        vehicleTypeFilter === "all" || vehicle.type === vehicleTypeFilter;

      return matchesSearch && matchesType;
    });

    return matches.sort((a, b) => {
      if (vehicleSort === "price-low") return a.price_value - b.price_value;
      if (vehicleSort === "price-high") return b.price_value - a.price_value;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [availableVehicles, vehicleSearch, vehicleTypeFilter, vehicleSort]);
  const vehiclePageCount = Math.max(
    1,
    Math.ceil(filteredVehicles.length / VEHICLES_PER_PAGE),
  );
  const paginatedVehicles = filteredVehicles.slice(
    (vehiclePage - 1) * VEHICLES_PER_PAGE,
    vehiclePage * VEHICLES_PER_PAGE,
  );
  const tradeDifference = selectedVehicle
    ? selectedVehicle.price_value - estimate
    : null;

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (status !== "submitting") setStatus("idle");
  };

  const patchUpload = (id: string, patch: Partial<Upload>) =>
    setUploads((cur) => cur.map((u) => (u.id === id ? { ...u, ...patch } : u)));

  const removeUpload = (id: string) => {
    setUploads((cur) => {
      const target = cur.find((u) => u.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      if (target?.media) URL.revokeObjectURL(target.media.previewUrl);
      return cur.filter((u) => u.id !== id);
    });
    void deleteStoredFile(id);
  };

  const startUpload = (id: string, file: File) => {
    patchUpload(id, { queued: false, progress: 0, error: undefined });

    uploadFileChunked(file, (p) => patchUpload(id, { progress: p }))
      .then((media) => {
        patchUpload(id, { media, progress: 100, file: undefined });
        void deleteStoredFile(id);
      })
      .catch((e: unknown) => {
        if (e instanceof AuthError) {
          setAuthed(false);
          startedRef.current.delete(id);
          void storeFile(id, file);
          patchUpload(id, { queued: true, progress: 0 });
          return;
        }
        patchUpload(id, {
          error: e instanceof Error ? e.message : "Upload failed.",
        });
      });
  };

  useEffect(() => {
    let cancelled = false;

    loadStoredFiles().then((items) => {
      if (cancelled || items.length === 0) return;

      setUploads((cur) => {
        const known = new Set(cur.map((u) => u.id));
        const room = Math.max(0, MAX_FILES - cur.length);
        const added: Upload[] = [];

        for (const { id, file } of items) {
          if (known.has(id) || added.length >= room) continue;
          const isVideo = file.type.startsWith("video/");
          added.push({
            id,
            name: file.name,
            kind: isVideo ? "video" : "image",
            progress: 0,
            file,
            queued: true,
            previewUrl: isVideo ? undefined : URL.createObjectURL(file),
          });
        }

        return added.length ? [...cur, ...added] : cur;
      });

      setRestored(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authed !== true) return;

    for (const u of uploads) {
      if (u.queued && u.file && !startedRef.current.has(u.id)) {
        startedRef.current.add(u.id);
        startUpload(u.id, u.file);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed, uploads]);

  const handleFiles = (list: FileList | null) => {
    if (!list) return;

    let count = uploads.length;

    for (const file of Array.from(list)) {
      if (count >= MAX_FILES) break;
      count++;

      const id = crypto.randomUUID();
      const isVideo = file.type.startsWith("video/");
      const kind: Upload["kind"] = isVideo ? "video" : "image";
      const tooBig = file.size > (isVideo ? MAX_VIDEO : MAX_IMAGE);

      if (!ACCEPTED.includes(file.type) || tooBig) {
        setUploads((c) => [
          ...c,
          {
            id,
            name: file.name,
            kind,
            progress: 0,
            error: tooBig ? "File is too large." : "Unsupported file type.",
          },
        ]);
        continue;
      }

      const previewUrl = isVideo ? undefined : URL.createObjectURL(file);

      setUploads((c) => [
        ...c,
        { id, name: file.name, kind, progress: 0, file, previewUrl, queued: true },
      ]);

      if (authed !== true) {
        void storeFile(id, file).then((ok) => {
          if (ok) return;
          setUploads((cur) =>
            cur.map((u) =>
              u.id === id && u.queued
                ? {
                  ...u,
                  queued: false,
                  error:
                    "Your browser couldn't keep this file while you sign in. Sign in first, then add it again.",
                }
                : u,
            ),
          );
        });
      }
    }

    if (fileInput.current) fileInput.current.value = "";
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "submitting") return;

    if (uploading) {
      showError("Please wait for your uploads to finish.");
      return;
    }

    if (
      !form.brand.trim() ||
      !form.model.trim() ||
      !form.year ||
      form.mileage.trim() === "" ||
      !form.fullName.trim()
    ) {
      showError("Please complete all required fields.");
      return;
    }

    if (!form.phone.trim() && !form.email.trim()) {
      showError("Please provide a phone number or an email address.");
      return;
    }

    if (mode === "trade" && tradeStep === 1) {
      setErrorMessage("");
      setStatus("idle");
      setTradeStep(2);
      return;
    }

    if (mode === "trade" && tradeStep === 4 && !selectedVehicle) {
      showError("Please select an active car for your trade-in.");
      setTradeStep(2);
      return;
    }

    const isAuthed = authed ?? (await checkAuth());
    if (!isAuthed) {
      redirectToAuth();
      return;
    }

    setStatus("submitting");
    setErrorMessage("");
    setToast(null);

    try {
      const res = await apiFetch("/sell-trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: form.fullName.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          brand: form.brand.trim(),
          model: form.model.trim(),
          year: Number(form.year),
          mileage: Number(form.mileage),
          type: form.type,
          condition: form.condition,
          estimate,
          trade_vehicle_id:
            mode === "trade" ? selectedVehicle?.id ?? null : null,
          media: uploads
            .filter((u) => u.media)
            .map((u) => ({ type: u.media!.type, path: u.media!.path })),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        setAuthed(false);
        redirectToAuth();
        return;
      }

      if (!res.ok) {
        const allErrors = data?.errors
          ? (Object.values(data.errors) as string[][]).flat().filter(Boolean)
          : [];
        showError(
          allErrors.length > 0
            ? allErrors.join(" ")
            : data?.message || "Something went wrong. Please try again.",
        );
        return;
      }

      uploads.forEach((u) => {
        if (u.media) URL.revokeObjectURL(u.media.previewUrl);
        if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
      });
      void clearStoredFiles();
      setStatus("success");
      setToast({
        type: "success",
        title: "Submitted",
        message:
          "Your vehicle details were submitted. Our team will contact you soon.",
      });
      setForm(initialForm);
      setRestored(false);
      setUploads([]);
      setTradeStep(1);
      setSelectedVehicleId(null);
    } catch {
      showError(
        "Unable to reach the server. Please check your connection and try again.",
      );
    }
  };

  const submitDisabled = status === "submitting" || uploading;
  const submitLabel =
    status === "submitting"
      ? "Submitting..."
      : uploading
        ? "Uploading files..."
        : null;

  const signInNote = authed === false && (
    <p className="text-center text-xs leading-5 text-zinc-400">
      You&apos;ll be asked to sign in or create an account when you submit.
      Your details and files are saved.
    </p>
  );

  const changeMode = (option: "sell" | "trade") => {
    setMode(option);
    setStatus("idle");
    setErrorMessage("");
    if (option === "sell") setTradeStep(1);
  };

  const pickCarStep = (
    <>
      <SectionHeading
        title="Which car would you like to trade for?"
        hint="Choose from our current inventory. Your estimate is compared with the listed price."
        action={
          <Link
            href="/showroom"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#FF5C68] transition hover:text-white"
          >
            Browse all cars <ArrowUpRight size={16} />
          </Link>
        }
      />

      <div className="mt-6">
        {vehiclesLoading ? (
          <div
            role="status"
            aria-label="Loading available cars"
            className="animate-pulse"
          >
            <span className="sr-only">Loading available cars...</span>
            <div
              aria-hidden="true"
              className="mb-5 grid gap-3 rounded-2xl border border-white/10 bg-[#071A38] p-4 md:grid-cols-[minmax(0,1fr)_200px_220px] md:items-end"
            >
              <div className="h-12 rounded-xl bg-white/[0.06]" />
              <div className="h-12 rounded-xl bg-white/[0.06]" />
              <div className="h-12 rounded-xl bg-white/[0.06]" />
            </div>
            <div
              aria-hidden="true"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {Array.from({ length: VEHICLES_PER_PAGE }, (_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#071A38]"
                >
                  <div className="aspect-[16/10] bg-white/[0.06]" />
                  <div className="space-y-3 p-4">
                    <div className="h-4 w-2/3 rounded bg-white/[0.08]" />
                    <div className="h-3 w-1/3 rounded bg-white/[0.06]" />
                    <div className="mt-3 h-5 w-1/2 rounded bg-white/[0.08]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : vehiclesError ? (
          <Banner tone="error">
            {vehiclesError}{" "}
            <button
              type="button"
              onClick={() => setVehiclesReload((c) => c + 1)}
              className="font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </Banner>
        ) : availableVehicles.length === 0 ? (
          <p className="rounded-2xl border border-white/10 p-5 text-sm text-zinc-400">
            No cars are available right now. Check back soon or browse the{" "}
            <Link
              href="/showroom"
              className="font-semibold text-[#FF5C68] underline underline-offset-4"
            >
              showroom
            </Link>
            .
          </p>
        ) : (
          <>
            <div className="mb-5 grid gap-3 rounded-2xl border border-white/10 bg-[#071A38] p-4 md:grid-cols-[minmax(0,1fr)_200px_220px] md:items-end">
              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  <Search size={14} /> Search cars
                </span>
                <input
                  type="search"
                  value={vehicleSearch}
                  onChange={(event) => {
                    setVehicleSearch(event.target.value);
                    setVehiclePage(1);
                  }}
                  placeholder="Name, year, type or location"
                  aria-label="Search active cars"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  <SlidersHorizontal size={14} /> Vehicle type
                </span>
                <select
                  value={vehicleTypeFilter}
                  onChange={(event) => {
                    setVehicleTypeFilter(event.target.value);
                    setVehiclePage(1);
                  }}
                  aria-label="Filter cars by vehicle type"
                  className={selectClass}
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
                  Sort by
                </span>
                <select
                  value={vehicleSort}
                  onChange={(event) => {
                    setVehicleSort(
                      event.target.value as
                      | "newest"
                      | "price-low"
                      | "price-high",
                    );
                    setVehiclePage(1);
                  }}
                  aria-label="Sort available cars"
                  className={selectClass}
                >
                  <option value="newest">Recently added</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                </select>
              </label>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <p>
                {filteredVehicles.length === 0
                  ? "No cars match your search or filters."
                  : `Showing ${(vehiclePage - 1) * VEHICLES_PER_PAGE + 1}–${Math.min(
                    vehiclePage * VEHICLES_PER_PAGE,
                    filteredVehicles.length,
                  )} of ${filteredVehicles.length} cars`}
              </p>
              {(vehicleSearch || vehicleTypeFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setVehicleSearch("");
                    setVehicleTypeFilter("all");
                    setVehiclePage(1);
                  }}
                  className="font-semibold text-[#FF5C68] hover:text-white"
                >
                  Clear filters
                </button>
              )}
            </div>

            {paginatedVehicles.length === 0 ? (
              <p className="rounded-2xl border border-white/10 p-8 text-center text-sm text-zinc-400">
                No active cars match those filters. Try changing your search or
                vehicle type.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paginatedVehicles.map((vehicle) => {
                  const image = resolveMediaUrl(vehicle.image, MEDIA_BASE_URL);
                  const isSelected = selectedVehicleId === vehicle.id;

                  return (
                    <button
                      key={vehicle.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedVehicleId(vehicle.id)}
                      className={`overflow-hidden rounded-2xl border bg-[#071A38] text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${isSelected
                        ? "border-[#D41F2D] ring-2 ring-[#D41F2D]/30"
                        : "border-white/10 hover:border-white/30"
                        }`}
                    >
                      <div className="relative flex aspect-[16/10] items-center justify-center bg-[#E6ECF7] p-3">
                        {image ? (
                          <Image
                            src={image}
                            alt={vehicle.name}
                            width={640}
                            height={400}
                            unoptimized
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <CarFront size={42} className="text-[#071A38]/35" />
                        )}
                        {isSelected && (
                          <span className="absolute right-3 top-3 rounded-full bg-[#D41F2D] p-1.5 text-white">
                            <CheckCircle2 size={16} />
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="font-bold text-white">{vehicle.name}</h3>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {vehicle.year}, {vehicle.type}
                        </p>
                        <p className="mt-3 font-bold text-white">{vehicle.price}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {vehiclePageCount > 1 && (
              <nav
                aria-label="Active car pages"
                className="mt-6 flex items-center justify-between border-t border-white/10 pt-5"
              >
                <button
                  type="button"
                  onClick={() => setVehiclePage((page) => Math.max(1, page - 1))}
                  disabled={vehiclePage === 1}
                  className={`${btnGhost} px-3 py-2 text-xs`}
                >
                  <ChevronLeft size={15} /> Previous
                </button>
                <p className="text-xs text-zinc-400" aria-live="polite">
                  Page {vehiclePage} of {vehiclePageCount}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setVehiclePage((page) =>
                      Math.min(vehiclePageCount, page + 1),
                    )
                  }
                  disabled={vehiclePage === vehiclePageCount}
                  className={`${btnGhost} px-3 py-2 text-xs`}
                >
                  Next <ChevronRight size={15} />
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      <WizardNav
        back={
          <button type="button" onClick={() => setTradeStep(1)} className={btnGhost}>
            <ArrowLeft size={16} /> Back
          </button>
        }
        next={
          <button
            type="button"
            disabled={!selectedVehicle}
            onClick={() => {
              setErrorMessage("");
              setStatus("idle");
              setTradeStep(3);
            }}
            className={btnPrimary}
          >
            See price breakdown <ArrowRight size={16} />
          </button>
        }
      />
    </>
  );

  const missingCar = (
    <Banner tone="error">
      {vehiclesLoading
        ? "Loading your selected car..."
        : "Your selected car is no longer available. Please pick another."}{" "}
      {!vehiclesLoading && (
        <button
          type="button"
          onClick={() => setTradeStep(2)}
          className="font-semibold underline underline-offset-4"
        >
          Choose a car
        </button>
      )}
    </Banner>
  );

  const breakdownStep = selectedVehicle ? (
    <>
      <SectionHeading title="Your estimated trade-in breakdown" />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Stat
          label="Your trade-in estimate"
          value={peso(estimate)}
          sub={`Range ${peso(rangeLow)} to ${peso(rangeHigh)}`}
        />
        <Stat
          label="Car you picked"
          value={<span className="text-lg">{selectedVehicle.name}</span>}
          sub={`${selectedVehicle.year}, ${selectedVehicle.type}. Listed at ${selectedVehicle.price}`}
        />
        <Stat
          accent
          label="Estimated difference"
          value={peso(Math.abs(tradeDifference ?? 0))}
          sub={
            tradeDifference !== null && tradeDifference >= 0
              ? "Estimated amount due after trade-in"
              : "Your trade-in is worth more than the listed price"
          }
        />
      </div>
      <p className="mt-5 rounded-2xl border border-white/10 bg-[#071A38] p-4 text-xs leading-5 text-zinc-400">
        This is a preliminary estimate. The final trade-in value and any amount
        due depend on inspection, verification and confirmation by our team.
      </p>
      <WizardNav
        back={
          <button type="button" onClick={() => setTradeStep(2)} className={btnGhost}>
            <ArrowLeft size={16} /> Back
          </button>
        }
        next={
          <button type="button" onClick={() => setTradeStep(4)} className={btnPrimary}>
            Review application <ArrowRight size={16} />
          </button>
        }
      />
    </>
  ) : (
    <>
      {missingCar}
      <WizardNav
        back={
          <button type="button" onClick={() => setTradeStep(2)} className={btnGhost}>
            <ArrowLeft size={16} /> Back
          </button>
        }
        next={null}
      />
    </>
  );

  const reviewRow = (k: string, v: ReactNode) => (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-zinc-400">{k}</dt>
      <dd className="text-right text-white">{v}</dd>
    </div>
  );

  const reviewStep = selectedVehicle ? (
    <>
      <SectionHeading
        title="Review your trade-in application"
        hint="Check your details before sending them to our team."
      />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#071A38] p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white">Your car</h3>
            <button
              type="button"
              onClick={() => setTradeStep(1)}
              className="text-sm font-semibold text-[#FF5C68] hover:text-white"
            >
              Edit
            </button>
          </div>
          <dl className="mt-4 space-y-3">
            {reviewRow("Vehicle", `${form.year} ${form.brand} ${form.model}`)}
            {reviewRow("Type", form.type)}
            {reviewRow("Condition", form.condition)}
            {reviewRow("Mileage", `${Number(form.mileage).toLocaleString()} km`)}
            <div className="border-t border-white/10 pt-3">
              {reviewRow(
                "Trade-in estimate",
                <strong>{peso(estimate)}</strong>,
              )}
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#071A38] p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white">Car you picked</h3>
            <button
              type="button"
              onClick={() => setTradeStep(2)}
              className="text-sm font-semibold text-[#FF5C68] hover:text-white"
            >
              Change
            </button>
          </div>
          <dl className="mt-4 space-y-3">
            {reviewRow(
              "Vehicle",
              `${selectedVehicle.year} ${selectedVehicle.name}`,
            )}
            {reviewRow("Listed price", selectedVehicle.price)}
            <div className="border-t border-white/10 pt-3">
              {reviewRow(
                "Estimated difference",
                <strong>{peso(Math.abs(tradeDifference ?? 0))}</strong>,
              )}
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#071A38] p-5 md:col-span-2">
          <h3 className="font-bold text-white">Contact</h3>
          <p className="mt-3 text-sm text-white">{form.fullName}</p>
          <p className="mt-1 text-sm text-zinc-400">
            {[form.phone, form.email].filter(Boolean).join(", ")}
          </p>
          <p className="mt-3 text-xs text-zinc-500">
            {uploads.length} photo or video{uploads.length === 1 ? "" : "s"}{" "}
            attached
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {status === "error" && <Banner tone="error">{errorMessage}</Banner>}
        {status === "success" && (
          <Banner tone="success">
            Your trade-in application was submitted. Our team will contact you
            soon.
          </Banner>
        )}
      </div>

      <WizardNav
        back={
          <button type="button" onClick={() => setTradeStep(3)} className={btnGhost}>
            <ArrowLeft size={16} /> Back
          </button>
        }
        next={
          <button
            type="submit"
            disabled={submitDisabled || status === "success"}
            className={btnPrimary}
          >
            {submitLabel ?? "Submit trade-in application"}
            <ArrowRight size={16} />
          </button>
        }
      />
      <div className="mt-3">{signInNote}</div>
    </>
  ) : (
    <>
      {missingCar}
      <WizardNav
        back={
          <button type="button" onClick={() => setTradeStep(2)} className={btnGhost}>
            <ArrowLeft size={16} /> Back
          </button>
        }
        next={null}
      />
    </>
  );


  return (
    <>
      <Navbar />

      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          className={`fixed right-4 top-24 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl border bg-[#0A2147] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.5)] ${toast.type === "success"
            ? "border-emerald-400/30"
            : "border-[#D41F2D]/40"
            }`}
        >
          <div className="flex items-start gap-3">
            {toast.type === "success" ? (
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-[#FF5C68]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">{toast.title}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-300">
                {toast.message}
              </p>
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}>
              <X size={16} className="text-zinc-500 hover:text-white" />
            </button>
          </div>
        </div>
      )}

      <main className="min-h-screen bg-[#071A38] text-white">
        {/* Hero + mode switch */}
        <section className="relative overflow-hidden border-b border-[#D41F2D]/20 bg-[#040E21]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end lg:px-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(191,152,13,0.18),transparent_50%)]" />
            <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="max-w-3xl">
                <div className="mb-5 flex items-center gap-3">
                  <span className="h-px w-10 bg-[#FF4D5A]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#FF5C68]">
                    Sell or trade your car
                  </span>
                </div>

                <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
                  Turn your current car into your{" "}
                  <span className="block text-[#FF5C68]">next upgrade</span>
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">
                  Get a competitive offer for your vehicle, trade it in for a
                  better fit, and move forward without the usual dealership
                  pressure.
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Sell or trade your car"
              className="grid w-full max-w-xs grid-cols-2 rounded-2xl border border-white/10 bg-[#071A38] p-1.5 lg:w-72"
            >
              {(["sell", "trade"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => changeMode(option)}
                  className={`rounded-xl px-5 py-3 text-sm font-bold transition ${mode === option
                    ? "bg-[#D41F2D] text-white"
                    : "text-zinc-400 hover:text-white"
                    }`}
                >
                  {option === "sell" ? "Sell my car" : "Trade in"}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Form area */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          {mode === "trade" && (
            <ol
              aria-label="Trade-in progress"
              className="mb-8 grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {TRADE_STEPS.map((label, index) => {
                const step = (index + 1) as TradeStep;
                const current = tradeStep === step;
                const complete = tradeStep > step;
                return (
                  <li
                    key={label}
                    aria-current={current ? "step" : undefined}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium ${current
                      ? "border-[#D41F2D]/60 bg-[#D41F2D]/10 text-white"
                      : complete
                        ? "border-emerald-400/20 text-emerald-300"
                        : "border-white/10 text-zinc-500"
                      }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${current
                        ? "bg-[#D41F2D] text-white"
                        : complete
                          ? "bg-emerald-400/20"
                          : "bg-white/10"
                        }`}
                    >
                      {complete ? <CheckCircle2 size={14} /> : step}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
          )}

          <form onSubmit={handleSubmit} noValidate={false}>
            {mode === "trade" && tradeStep > 1 ? (
              <div className={`${card} p-5 sm:p-8`}>
                {tradeStep === 2
                  ? pickCarStep
                  : tradeStep === 3
                    ? breakdownStep
                    : reviewStep}
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
                {/* Left: details */}
                <div className={`${card} p-5 sm:p-8`}>
                  <SectionHeading
                    title={
                      mode === "sell"
                        ? "Tell us about your car"
                        : "Tell us about your trade-in"
                    }
                    hint="Your estimate updates as you type."
                  />

                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <Field label="Brand" required>
                      <input type="text" name="brand" value={form.brand} onChange={handleChange} placeholder="e.g. BMW" required className={inputClass} />
                    </Field>
                    <Field label="Model" required>
                      <input type="text" name="model" value={form.model} onChange={handleChange} placeholder="e.g. 5 Series" required className={inputClass} />
                    </Field>
                    <Field label="Year" required>
                      <input type="number" name="year" min="2000" max="2035" value={form.year} onChange={handleChange} placeholder="2023" required className={inputClass} />
                    </Field>
                    <Field label="Vehicle type" required>
                      <select name="type" value={form.type} onChange={handleChange} className={selectClass}>
                        <option>Sedan</option>
                        <option>SUV</option>
                        <option>Hatchback</option>
                        <option>Truck</option>
                        <option>Luxury</option>
                      </select>
                    </Field>
                    <Field label="Mileage" required>
                      <div className="relative">
                        <input type="number" name="mileage" min="0" value={form.mileage} onChange={handleChange} placeholder="18,500" required className={`${inputClass} pr-14`} />
                        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs text-zinc-500">
                          km
                        </span>
                      </div>
                    </Field>
                    <Field label="Condition" required>
                      <select name="condition" value={form.condition} onChange={handleChange} className={selectClass}>
                        <option>Excellent</option>
                        <option>Good</option>
                        <option>Fair</option>
                      </select>
                    </Field>
                  </div>

                  {/* Photos & videos */}
                  <div className="mt-8 border-t border-white/10 pt-7">
                    <h3 className="text-lg font-bold">Photos and videos</h3>
                    <p className="mt-1 text-sm text-zinc-400">
                      Optional. Clear photos help us give a more accurate offer.
                    </p>

                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      disabled={uploads.length >= MAX_FILES}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 p-6 text-sm text-zinc-300 transition hover:border-[#D41F2D]/60 hover:text-white disabled:opacity-50"
                    >
                      <ImagePlus size={18} />
                      Add photos or videos (up to {MAX_FILES})
                    </button>
                    <input
                      ref={fileInput}
                      type="file"
                      multiple
                      accept={ACCEPTED.join(",")}
                      className="hidden"
                      onChange={(e) => handleFiles(e.target.files)}
                    />

                    {authed === false && (
                      <p className="mt-2 text-xs leading-5 text-zinc-500">
                        You can add files now. They upload automatically after
                        you sign in.
                      </p>
                    )}

                    {uploads.length > 0 && (
                      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                        {uploads.map((u) => (
                          <li
                            key={u.id}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#071A38] p-3 text-xs"
                          >
                            {u.kind === "image" &&
                              (u.media?.previewUrl ?? u.previewUrl) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={u.media?.previewUrl ?? u.previewUrl}
                                alt=""
                                className="h-10 w-10 shrink-0 rounded-lg object-cover"
                              />
                            ) : (
                              <Film size={18} className="shrink-0 text-[#FF5C68]" />
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-white">{u.name}</p>
                              {u.error ? (
                                <p className="mt-0.5 text-[#FF5C68]">{u.error}</p>
                              ) : u.queued && authed !== true ? (
                                <p className="mt-0.5 text-zinc-500">
                                  Uploads after you sign in
                                </p>
                              ) : (
                                <div className="mt-1.5 h-1 rounded-full bg-white/10">
                                  <div
                                    className="h-1 rounded-full bg-[#D41F2D] transition-all"
                                    style={{ width: `${u.progress}%` }}
                                  />
                                </div>
                              )}
                            </div>

                            <button type="button" aria-label={`Remove ${u.name}`} onClick={() => removeUpload(u.id)}>
                              <X size={16} className="text-zinc-500 hover:text-white" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Contact */}
                  <div className="mt-8 border-t border-white/10 pt-7">
                    <h3 className="text-lg font-bold">How can we reach you?</h3>
                    <p className="mt-1 text-sm text-zinc-400">
                      Add a phone number, an email, or both.
                    </p>

                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      <Field label="Full name" required className="sm:col-span-2">
                        <input type="text" name="fullName" value={form.fullName} onChange={handleChange} placeholder="Juan Dela Cruz" autoComplete="name" required className={inputClass} />
                      </Field>
                      <Field label="Phone">
                        <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="09XX XXX XXXX" autoComplete="tel" className={inputClass} />
                      </Field>
                      <Field label="Email">
                        <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" className={inputClass} />
                      </Field>
                    </div>
                  </div>
                </div>

                {/* Right: sticky estimate */}
                <aside className="lg:sticky lg:top-24">
                  <div className="overflow-hidden rounded-3xl border border-[#D41F2D]/30 bg-[#0A2147]">
                    <div className="h-1 bg-[#D41F2D]" />
                    <div className="p-5 sm:p-7">
                      <p className="text-sm font-medium text-zinc-400">
                        {mode === "sell" ? "Your car's value" : "Trade-in value"}
                      </p>
                      <p className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
                        {peso(estimate)}
                      </p>
                      <p className="mt-2 text-xs text-zinc-500">
                        Preliminary estimate, subject to inspection.
                      </p>

                      <dl className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#071A38] text-sm">
                        <div className="flex justify-between gap-4 p-4">
                          <dt className="text-zinc-400">Market range</dt>
                          <dd className="text-right font-bold">
                            {peso(rangeLow)} to {peso(rangeHigh)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 p-4">
                          <dt className="text-zinc-400">Condition</dt>
                          <dd className="font-bold">{form.condition}</dd>
                        </div>
                      </dl>

                      <div className="mt-6 space-y-3">
                        {status === "error" && (
                          <Banner tone="error">
                            <p className="font-bold">Submission failed</p>
                            <p className="mt-1 text-xs leading-5 text-zinc-300">
                              {errorMessage}
                            </p>
                          </Banner>
                        )}
                        {status === "success" && (
                          <Banner tone="success">
                            <p className="font-bold">Submitted</p>
                            <p className="mt-1 text-xs leading-5 text-zinc-300">
                              Our team will contact you soon.
                            </p>
                          </Banner>
                        )}

                        <button type="submit" disabled={submitDisabled} className={`${btnPrimary} w-full py-3.5`}>
                          <BadgeCheck size={18} />
                          {submitLabel ??
                            (mode === "trade"
                              ? "Choose a car to trade for"
                              : "Submit for review")}
                        </button>

                        <Link href="/showroom" className={`${btnGhost} w-full py-3.5`}>
                          <CarFront size={18} className="text-[#FF5C68]" />
                          View showroom
                        </Link>

                        {signInNote}

                        {restored && authed === true && status !== "success" && (
                          <p role="status" className="text-center text-xs leading-5 text-[#7DB8EE]">
                            Welcome back. Your details were restored and your
                            files are uploading. Review everything, then
                            submit.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 flex items-start gap-2.5 px-1 text-xs leading-5 text-zinc-500">
                    <Sparkles size={14} className="mt-0.5 shrink-0 text-[#FF5C68]" />
                    Your final offer may vary with inspection results, vehicle
                    history, documentation and market conditions.
                  </p>
                </aside>
              </div>
            )}
          </form>
        </section>

        {/* Why Choose Us Section */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 flex items-center justify-center gap-3">
              <span className="h-px w-10 bg-[#D41F2D]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#FF5C68]">
                Why drivers choose us
              </span>
              <span className="h-px w-10 bg-[#D41F2D]" />
            </div>

            <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
              A car buying experience built around you.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {values.map((value) => {
              const Icon = value.icon;

              return (
                <div
                  key={value.title}
                  className="group rounded-[26px] border border-white/10 bg-[#071A38] p-6 transition-all duration-300 hover:border-[#D41F2D]/50 hover:bg-[#071A38] hover:shadow-[0_15px_50px_rgba(0,0,0,0.25)]"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D41F2D]/30 bg-[#D41F2D]/10 text-[#FF5C68] transition-all duration-300 group-hover:border-[#D41F2D]/60 group-hover:bg-[#D41F2D]/20">
                      <Icon size={22} />
                    </div>

                    <h3 className="text-md font-bold leading-tight text-white sm:text-xl">
                      {value.title}
                    </h3>
                  </div>

                  <p className="text-md mt-5 leading-7 text-zinc-400">
                    {value.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
        <CTA />
      </main>
      <Footer />
    </>
  );
}