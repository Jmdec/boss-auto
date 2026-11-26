"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import { useAuth } from "@/context/auth-context";
import { useCart } from "@/context/cart-context";
import { placeOrder, type ApiError } from "@/lib/api";

const DOWNPAYMENT_RATE = 0.2; // 20% — keep in sync with OrderController.php
const MAX_PROOF_SIZE_MB = 5;
const TEST_DRIVE_PREFILL_KEY = "test-drive-checkout-prefill";

const CHECKOUT_PATH = "/checkout"; // ADJUST if your route is different
const LOGIN_URL = `/login?redirect=${encodeURIComponent(CHECKOUT_PATH)}`;

type PaymentMethodId = "bank_transfer" | "online_payment" | "cash";

const PAYMENT_METHODS: {
  id: PaymentMethodId;
  label: string;
  bankName?: string;
  accountName: string;
  accountNumber: string; // shown to the customer
  copyValue: string; // what the copy button copies
}[] = [
    {
      id: "bank_transfer",
      label: "Bank transfer",
      accountName: "Justin De Castro",
      accountNumber: "6390 0000 0000", // ADJUST
      copyValue: "63900000000", // ADJUST
    },
    {
      id: "online_payment",
      label: "Online Payment",
      accountName: "Justin De Castro",
      accountNumber: "6390 0000 0000", // ADJUST
      copyValue: "63900000000", // ADJUST
    },
    {
      id: "cash",
      label: "Cash",
      accountName: "Justin De Castro",
      accountNumber: "6390 0000 0000", // ADJUST
      copyValue: "63900000000", // ADJUST
    },
  ];

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

const getPriceValue = (price: string): number | null => {
  const value = Number(String(price ?? "").replace(/[₱,\s]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
};

const formatPrice = (value: number) =>
  `₱${value.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;

type FormState = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  reference: string;
};

type ErrorKey = keyof FormState | "proof";

const initialForm: FormState = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
  reference: "",
};

const serverFieldMap: Record<string, ErrorKey> = {
  full_name: "fullName",
  email: "email",
  phone: "phone",
  address: "address",
  notes: "notes",
  payment_reference: "reference",
  payment_proof: "proof",
};

const inputClasses =
  "w-full rounded-xl border border-white/10 bg-[#040E21]/60 px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none transition-colors hover:border-white/20 focus:border-[#D41F2D] focus:ring-2 focus:ring-[#D41F2D]/30 aria-[invalid=true]:border-[#D41F2D]/70";

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-white/10 ${className}`}
    />
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#071A38] text-white">{children}</main>
      <Footer />
    </>
  );
}

function PageHeader({
  backHref,
  backLabel,
  subtitle,
}: {
  backHref: string;
  backLabel: string;
  subtitle?: React.ReactNode;
}) {
  return (
    <header>
      <div className="flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className={`inline-flex items-center gap-2 rounded text-sm font-medium text-[#FF5C68] transition-colors hover:text-white ${focusRing}`}
        >
          <ArrowLeft size={16} />
          {backLabel}
        </Link>

        <div className="flex items-center gap-3">
          <span className="h-px w-10 bg-[#D41F2D]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#FF5C68]">
            Reservation Details
          </span>
        </div>
      </div>

      <h1 className="mt-4 text-4xl font-black tracking-tight text-white sm:text-5xl">
        Reservation
      </h1>

      <div className="mt-3 min-h-5 text-sm text-zinc-400">{subtitle}</div>
    </header>
  );
}

function SectionCard({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[28px] border border-white/10 bg-[#071A38] p-5 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D41F2D]/15 text-xs font-bold text-[#FF5C68] ring-1 ring-[#D41F2D]/30">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-7 text-white">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-zinc-400">{description}</p>
          )}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  optional = false,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400"
      >
        {label}
        {optional && (
          <span className="ml-1 font-normal normal-case text-zinc-600">
            (optional)
          </span>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-[#FF5C68]">
          {error}
        </p>
      )}
    </div>
  );
}

function SummaryLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-zinc-400">{label}</dt>
      <dd className={strong ? "font-bold text-white" : "font-semibold text-white"}>
        {value}
      </dd>
    </div>
  );
}

function FormCardSkeleton({ fields }: { fields: number }) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-[#071A38] p-5 sm:p-8">
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-7 !rounded-full" />
        <Skeleton className="h-6 w-48" />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className={i === 0 ? "sm:col-span-2" : ""}>
            <Skeleton className="mb-2 h-3 w-24" />
            <Skeleton className="h-12 w-full !rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="rounded-[28px] border border-[#D41F2D]/20 bg-[#071A38] p-6 lg:sticky lg:top-24">
      <Skeleton className="h-6 w-32" />
      <div className="mt-5 space-y-4 border-b border-white/10 pb-5">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-14 w-20 shrink-0 !rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-3 border-b border-white/10 pb-5">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-28" />
      </div>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading checkout"
      className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start"
    >
      <div className="min-w-0 space-y-6">
        <FormCardSkeleton fields={5} />
        <div className="rounded-[28px] border border-white/10 bg-[#071A38] p-5 sm:p-8">
          <div className="flex items-center gap-3">
            <Skeleton className="h-7 w-7 !rounded-full" />
            <Skeleton className="h-6 w-56" />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 !rounded-xl" />
            ))}
          </div>
          <Skeleton className="mt-4 h-36 w-full !rounded-2xl" />
          <Skeleton className="mt-5 h-32 w-full !rounded-2xl" />
        </div>
        <Skeleton className="h-12 w-full !rounded-full" />
      </div>
      <SummarySkeleton />
      <span className="sr-only">Loading checkout...</span>
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { items, clearCart, isHydrated } = useCart();

  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [paidAmount, setPaidAmount] = useState(0);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("bank_transfer");
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState("");
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (authLoading || isSubmitted) return;
    if (!user) router.replace(LOGIN_URL);
  }, [user, authLoading, isSubmitted, router]);

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      fullName: current.fullName || user.name || "",
      email: current.email || user.email || "",
      phone: current.phone || user.phone || "",
    }));
  }, [user]);

  // Preview of the selected screenshot.
  useEffect(() => {
    if (!proof) {
      setProofPreview("");
      return;
    }
    const url = URL.createObjectURL(proof);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proof]);

  // Vehicles are one-of-a-kind units: no quantity, each is counted once.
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

  const hasTotal = pricedCount > 0;
  const downpayment = Math.round(total * DOWNPAYMENT_RATE);
  const balance = total - downpayment;
  const downpaymentLabel = hasTotal ? formatPrice(downpayment) : "—";

  const selectedMethod = PAYMENT_METHODS.find((m) => m.id === paymentMethod)!;

  const focusFirstInvalid = () => {
    requestAnimationFrame(() => {
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    });
  };

  const handleChange =
    (field: keyof FormState) =>
      (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm((current) => ({ ...current, [field]: event.target.value }));
        setErrors((current) => ({ ...current, [field]: undefined }));
      };

  const handleProofChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrors((c) => ({ ...c, proof: "Please upload an image file." }));
      event.target.value = "";
      return;
    }
    if (file.size > MAX_PROOF_SIZE_MB * 1024 * 1024) {
      setErrors((c) => ({
        ...c,
        proof: `Image must be ${MAX_PROOF_SIZE_MB}MB or smaller.`,
      }));
      event.target.value = "";
      return;
    }

    setProof(file);
    setErrors((c) => ({ ...c, proof: undefined }));
  };

  const removeProof = () => {
    setProof(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(selectedMethod.copyValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<ErrorKey, string>> = {};

    if (!form.fullName.trim()) nextErrors.fullName = "Full name is required.";
    if (!form.email.trim()) {
      nextErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!form.phone.trim()) nextErrors.phone = "Phone number is required.";
    if (paymentMethod !== "cash" && !form.reference.trim()) {
      nextErrors.reference = "Reference number is required.";
    }
    if (paymentMethod !== "cash" && !proof) {
      nextErrors.proof = "Upload your payment screenshot.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) focusFirstInvalid();
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    // Login is required to place an order.
    if (!user) {
      router.replace(LOGIN_URL);
      return;
    }
    if (items.length === 0 || !validate()) return;

    if (paymentMethod !== "cash" && !proof) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
      // Multipart, because we're uploading the screenshot.
      const data = new FormData();
      data.append("full_name", form.fullName.trim());
      data.append("email", form.email.trim());
      data.append("phone", form.phone.trim());
      if (form.address.trim()) data.append("address", form.address.trim());
      if (form.notes.trim()) data.append("notes", form.notes.trim());

      // Only ids + quantity (always 1: each vehicle is a single unit).
      // The server calculates prices and the applicable cash total or deposit.
      items.forEach((item, i) => {
        data.append(`items[${i}][vehicle_id]`, String(item.id));
        data.append(`items[${i}][quantity]`, "1");
      });

      data.append("payment_method", paymentMethod);
      if (form.reference.trim())
        data.append("payment_reference", form.reference.trim());
      if (proof) data.append("payment_proof", proof);

      const result = await placeOrder(data);

      if (paymentMethod === "cash") {
        try {
          sessionStorage.setItem(
            TEST_DRIVE_PREFILL_KEY,
            JSON.stringify({
              full_name: form.fullName.trim(),
              email: form.email.trim(),
              phone: form.phone.trim(),
            }),
          );
        } catch (error) {
          console.error("Could not save checkout details for test-drive scheduling.", error);
        }
        clearCart();
        router.push(`/test-drive?vehicle_id=${items[0].id}`);
        return;
      }

      setOrderNumber(result?.data?.order_number ?? "");
      setPaidAmount(Number(result?.data?.downpayment ?? downpayment));
      setIsSubmitted(true);
      clearCart();
    } catch (err) {
      const apiErr = err as ApiError;

      // Session expired while filling in the form -> back to login
      if (apiErr?.status === 401 || apiErr?.status === 419) {
        router.replace(LOGIN_URL);
        return;
      }

      // Laravel 422 -> show messages under the matching fields.
      if (apiErr?.errors) {
        const fieldErrors: Partial<Record<ErrorKey, string>> = {};
        for (const [key, messages] of Object.entries(apiErr.errors)) {
          const field = serverFieldMap[key];
          if (field) fieldErrors[field] = messages[0];
        }
        setErrors(fieldErrors);
        focusFirstInvalid();
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <PageShell>
        <div className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center px-4 py-12">
          <div className="w-full rounded-[28px] border border-[#D41F2D]/30 bg-[#071A38] px-6 py-10 text-center shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:px-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D41F2D]/40 bg-[#D41F2D]/10">
              <CheckCircle2 className="text-[#FF5C68]" size={30} />
            </div>

            <h1 className="mt-6 text-3xl font-black tracking-tight text-white">
              Reservation submitted
            </h1>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Thank you! We&apos;ll verify your payment and a sales advisor will
              contact you to confirm the next steps.
            </p>

            <dl className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#040E21]/50 text-left text-sm">
              {orderNumber && (
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-zinc-400">Reservation number</dt>
                  <dd className="font-semibold text-[#5FA8E8]">
                    {orderNumber}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-zinc-400">Downpayment sent</dt>
                <dd className="font-semibold text-white">
                  {formatPrice(paidAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-zinc-400">Status</dt>
                <dd className="font-semibold text-white">
                  Waiting for payment verification
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/showroom"
                className={`inline-flex items-center justify-center rounded-full bg-[#D41F2D] px-5 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 ${focusRing}`}
              >
                Continue browsing
              </Link>
              <Link
                href="/"
                className={`inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition-all hover:border-[#D41F2D]/60 hover:bg-white/10 ${focusRing}`}
              >
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  if (authLoading || !isHydrated || !user) {
    const redirecting = !authLoading && !user;
    return (
      <PageShell>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <PageHeader
            backHref="/cart"
            backLabel="Back to reservation"
            subtitle={
              redirecting ? (
                <span role="status">Redirecting to login...</span>
              ) : (
                <Skeleton className="h-4 w-56" />
              )
            }
          />
          <CheckoutSkeleton />
        </div>
      </PageShell>
    );
  }

  if (items.length === 0) {
    return (
      <PageShell>
        <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
          <div className="w-full rounded-[28px] border border-dashed border-white/15 bg-[#071A38] px-6 py-14 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D41F2D]/30 bg-[#D41F2D]/10">
              <Car className="text-[#FF5C68]" size={26} />
            </div>
            <p className="mt-6 text-xl font-semibold text-white">
              No vehicle selected
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Select a vehicle from the showroom before checking out.
            </p>
            <Link
              href="/showroom"
              className={`mt-6 inline-flex items-center gap-2 rounded-full bg-[#D41F2D] px-5 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 ${focusRing}`}
            >
              Browse showroom
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <PageHeader
          backHref="/cart"
          backLabel="Back to reservation"
          subtitle={
            <>
              Reserving as{" "}
              <span className="font-semibold text-white">{user.email}</span>
            </>
          }
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          {/* Form */}
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            className="min-w-0 space-y-6"
          >
            {/* 1. Contact */}
            <SectionCard
              step={1}
              title="Contact information"
              description="We'll use these details to reach you about your reservation."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="fullName"
                  label="Full name"
                  error={errors.fullName}
                  className="sm:col-span-2"
                >
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={handleChange("fullName")}
                    placeholder="Juan Dela Cruz"
                    className={inputClasses}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={
                      errors.fullName ? "fullName-error" : undefined
                    }
                  />
                </Field>

                <Field id="email" label="Email address" error={errors.email}>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange("email")}
                    placeholder="you@email.com"
                    className={inputClasses}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "email-error" : undefined}
                  />
                </Field>

                <Field id="phone" label="Phone number" error={errors.phone}>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={handleChange("phone")}
                    placeholder="09XX XXX XXXX"
                    className={inputClasses}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? "phone-error" : undefined}
                  />
                </Field>

                {paymentMethod !== "cash" && (
                  <Field
                    id="address"
                    label="Delivery / pickup address"
                    optional
                    error={errors.address}
                    className="sm:col-span-2"
                  >
                    <input
                      id="address"
                      type="text"
                      autoComplete="street-address"
                      value={form.address}
                      onChange={handleChange("address")}
                      placeholder="Street, City, Province"
                      className={inputClasses}
                      aria-invalid={Boolean(errors.address)}
                      aria-describedby={
                        errors.address ? "address-error" : undefined
                      }
                    />
                  </Field>
                )}

                <Field
                  id="notes"
                  label="Additional notes"
                  optional
                  error={errors.notes}
                  className="sm:col-span-2"
                >
                  <textarea
                    id="notes"
                    value={form.notes}
                    onChange={handleChange("notes")}
                    placeholder="Preferred schedule, financing questions, trade-in details..."
                    rows={3}
                    className={`${inputClasses} resize-none`}
                  />
                </Field>
              </div>
            </SectionCard>

            {/* 2. Payment */}
            <SectionCard
              step={2}
              title={
                paymentMethod === "cash"
                  ? "Test drive booking"
                  : `Downpayment (${Math.round(DOWNPAYMENT_RATE * 100)}%)`
              }
              description={
                paymentMethod === "cash" ? (
                  "Submit your cash reservation first, then choose a test-drive date and available time."
                ) : (
                  <>
                    Send{" "}
                    <span className="font-semibold text-[#5FA8E8]">
                      {downpaymentLabel}
                    </span>{" "}
                    using any method below, then upload your screenshot.
                  </>
                )
              }
            >
              <div
                role="radiogroup"
                aria-label="Payment method"
                className="grid grid-cols-3 gap-2"
              >
                {PAYMENT_METHODS.map((method) => {
                  const active = method.id === paymentMethod;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`rounded-xl border px-2 py-3 text-sm font-semibold transition-colors ${active
                          ? "border-[#D41F2D] bg-[#D41F2D]/10 text-white"
                          : "border-white/10 bg-[#040E21]/60 text-zinc-300 hover:border-white/25"
                        } ${focusRing}`}
                    >
                      {method.label}
                    </button>
                  );
                })}
              </div>

              {paymentMethod === "cash" ? (
                <p className="mt-4 rounded-2xl border border-[#D41F2D]/20 bg-[#040E21]/50 p-4 text-sm leading-6 text-zinc-300">
                  After your reservation is submitted, choose a test-drive date
                  and available time for your selected vehicle.
                </p>
              ) : (
                <>
                  <dl className="mt-4 divide-y divide-white/10 rounded-2xl border border-[#D41F2D]/20 bg-[#040E21]/50 text-sm">
                    {selectedMethod.bankName && (
                      <div className="flex items-center justify-between gap-4 px-4 py-3">
                        <dt className="text-zinc-400">Bank</dt>
                        <dd className="font-semibold text-white">
                          {selectedMethod.bankName}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <dt className="text-zinc-400">Account name</dt>
                      <dd className="text-right font-semibold text-white">
                        {selectedMethod.accountName}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <dt className="text-zinc-400">
                        {selectedMethod.id === "bank_transfer" ? "Account number" : "Number"}
                      </dt>
                      <dd className="flex items-center gap-2 font-semibold text-white">
                        {selectedMethod.accountNumber}
                        <button
                          type="button"
                          onClick={copyNumber}
                          aria-label={copied ? "Copied" : "Copy account number"}
                          className={`rounded-full border border-white/10 p-1.5 text-zinc-300 transition-colors hover:border-[#D41F2D]/60 hover:text-[#FF5C68] ${focusRing}`}
                        >
                          {copied ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <dt className="text-zinc-400">Amount to send</dt>
                      <dd className="text-base font-black text-[#FF5C68]">
                        {downpaymentLabel}
                      </dd>
                    </div>
                  </dl>

                  {/* Screenshot upload */}
                  <div className="mt-6">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">
                      Payment screenshot
                    </span>

                    <input
                      ref={fileInputRef}
                      id="proof"
                      type="file"
                      accept="image/*"
                      onChange={handleProofChange}
                      className="hidden"
                      tabIndex={-1}
                    />

                    {proof ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#040E21]/50 p-3">
                        {proofPreview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={proofPreview}
                            alt="Payment screenshot preview"
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="h-16 w-16 shrink-0 rounded-xl bg-white/5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {proof.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {(proof.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={removeProof}
                          aria-label="Remove screenshot"
                          className={`rounded-full border border-white/10 p-2 text-zinc-300 transition-colors hover:border-[#E8404B]/60 hover:text-[#FF5C68] ${focusRing}`}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-invalid={Boolean(errors.proof)}
                        aria-describedby={errors.proof ? "proof-error" : undefined}
                        className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-8 text-sm transition-colors hover:border-[#D41F2D]/60 ${errors.proof
                            ? "border-[#E8404B]/60 text-[#FF5C68]"
                            : "border-white/20 text-zinc-400"
                          } ${focusRing}`}
                      >
                        <Upload size={20} className="text-[#FF5C68]" />
                        Tap to upload screenshot
                        <span className="text-xs text-zinc-600">
                          JPG, PNG or WEBP · max {MAX_PROOF_SIZE_MB}MB
                        </span>
                      </button>
                    )}

                    {errors.proof && (
                      <p
                        id="proof-error"
                        role="alert"
                        className="mt-1.5 text-xs text-[#FF5C68]"
                      >
                        {errors.proof}
                      </p>
                    )}
                  </div>

                  <Field
                    id="reference"
                    label="Reference number"
                    error={errors.reference}
                    className="mt-5"
                  >
                    <input
                      id="reference"
                      type="text"
                      required
                      value={form.reference}
                      onChange={handleChange("reference")}
                      placeholder="e.g. GCash ref. no."
                      className={inputClasses}
                      aria-invalid={Boolean(errors.reference)}
                      aria-describedby={
                        errors.reference ? "reference-error" : undefined
                      }
                    />
                  </Field>

                  <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs leading-5 text-zinc-400">
                    <ShieldCheck
                      size={16}
                      className="mt-0.5 shrink-0 text-[#FF5C68]"
                    />
                    <p>
                      Your order is confirmed once we verify your payment
                      screenshot.
                      {hasTotal && (
                        <>
                          {" "}
                          The remaining {formatPrice(balance)} balance will be
                          arranged with your sales advisor.
                        </>
                      )}
                    </p>
                  </div>
                </>
              )}
            </SectionCard>

            {submitError && (
              <p
                role="alert"
                className="rounded-2xl border border-[#D41F2D]/30 bg-[#D41F2D]/10 px-4 py-3 text-sm text-[#FF5C68]"
              >
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex w-full items-center justify-center gap-2 rounded-full bg-[#D41F2D] px-5 py-4 text-sm font-bold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
            >
              {isSubmitting
                ? "Submitting..."
                : paymentMethod === "cash"
                  ? "Submit reservation & schedule test drive"
                  : hasTotal
                    ? `Submit order • ${downpaymentLabel} downpayment`
                    : "Submit order"}
            </button>
          </form>

          {/* Order summary */}
          <aside className="min-w-0 rounded-[28px] border border-[#D41F2D]/20 bg-[#071A38] p-6 shadow-[0_25px_80px_rgba(0,0,0,0.35)] lg:sticky lg:top-24">
            <h2 className="text-lg font-bold text-white">Your order</h2>

            <ul className="mt-5 space-y-4 border-b border-white/10 pb-5">
              {items.map((item) => {
                const price = getPriceValue(item.price);
                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-[#040E21]">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt=""
                          fill
                          sizes="80px"
                          unoptimized
                          className="object-contain p-1"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {item.year} • {item.type}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#FF5C68]">
                      {price !== null ? formatPrice(price) : "Ask price"}
                    </span>
                  </li>
                );
              })}
            </ul>

            {paymentMethod !== "cash" && (
              <dl className="mt-5 space-y-3 border-b border-white/10 pb-5 text-sm">
                <SummaryLine
                  label="Total price"
                  value={hasTotal ? formatPrice(total) : "—"}
                />
                <SummaryLine
                  label={`Balance (${100 - Math.round(DOWNPAYMENT_RATE * 100)}%)`}
                  value={hasTotal ? formatPrice(balance) : "—"}
                />
              </dl>
            )}

            {unpricedCount > 0 && (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                {unpricedCount} vehicle{unpricedCount === 1 ? "" : "s"} without
                a listed price {unpricedCount === 1 ? "is" : "are"} not
                included. A sales advisor will confirm the final amount.
              </p>
            )}

            <div className="mt-5 flex items-center justify-between gap-4">
              <span className="text-base font-semibold text-white">
                {paymentMethod === "cash"
                  ? "Total"
                  : "Downpayment due today"}
              </span>
              <span className="text-2xl font-black text-[#FF5C68]">
                {paymentMethod === "cash" && hasTotal
                  ? formatPrice(total)
                  : downpaymentLabel}
              </span>
            </div>
          </aside>
        </div>
      </div>
    </PageShell>
  );
}