// components/layout/user-menu.tsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CarFront,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogIn,
  LogOut,
} from "lucide-react";

import { useAuth } from "@/context/auth-context";

const LOGIN_HREF = "/login"; // ADJUST if your login page lives elsewhere
const ORDERS_HREF = "/orders";
const REQUESTS_HREF = "/my-requests";
const PARTNER_DASHBOARD_HREF = {
  reseller: "/reseller/dashboard",
  agent: "/agent/dashboard",
} as const;

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export default function UserMenu({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when navigating.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push("/");
    router.refresh();
  };
  const dashboardHref =
    user?.role === "reseller" || user?.role === "agent"
      ? PARTNER_DASHBOARD_HREF[user.role]
      : null;

  // Still checking who's logged in -> placeholder, so the navbar doesn't jump.
  if (isLoading) {
    return (
      <div
        aria-hidden
        className={
          variant === "mobile"
            ? "h-14 w-full animate-pulse rounded-xl bg-white/10"
            : "h-11 w-11 animate-pulse rounded-full bg-white/10 sm:h-12 sm:w-12"
        }
      />
    );
  }

  // Logged out -> Login button.
  if (!user) {
    return (
      <Link
        href={LOGIN_HREF}
        className={`flex items-center justify-center gap-2 border border-white/15 bg-[#040E21]/30 text-sm font-semibold text-white backdrop-blur-md transition-all duration-300 hover:border-[#D41F2D] hover:text-[#5FA8E8] ${variant === "mobile" ? "h-14 w-full rounded-xl px-4" : "h-11 rounded-full px-3 sm:h-12 sm:px-4"} ${focusRing}`}
      >
        <LogIn size={18} strokeWidth={2} />
        <span>Login</span>
      </Link>
    );
  }

  // Logged in -> avatar + dropdown.
  return (
    <div
      ref={containerRef}
      className={variant === "mobile" ? "w-full" : "relative"}
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={variant === "mobile" ? "Toggle profile menu" : "Account menu"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="account-menu"
        className={`flex items-center border border-[#D41F2D]/60 bg-[#D41F2D] text-sm font-black text-black shadow-[0_10px_30px_rgba(191,152,13,0.25)] transition-all duration-300 hover:bg-[#E8404B] ${variant === "mobile" ? "min-h-16 w-full justify-start gap-3 rounded-xl px-3 text-left" : "h-11 w-11 justify-center rounded-full sm:h-12 sm:w-12"} ${focusRing}`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#040E21]/15">
          {getInitials(user.name)}
        </span>
        {variant === "mobile" && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-left text-sm font-bold">
                {user.name}
              </span>
              <span className="mt-0.5 block truncate text-left text-xs font-medium text-black/70">
                {user.email}
              </span>
            </span>
            <ChevronDown
              size={18}
              className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </>
        )}
      </button>

      {open && (
        <div
          id="account-menu"
          role="menu"
          className={`${variant === "mobile" ? "mt-2 w-full" : "absolute right-0 top-full z-50 mt-3 w-64"} overflow-hidden rounded-2xl border border-white/10 bg-[#071A38] shadow-[0_20px_60px_rgba(0,0,0,0.55)]`}
        >
          <div className="border-b border-white/10 px-4 py-3">
            <p className="truncate text-sm font-semibold text-white">
              {user.name}
            </p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>

          <div className="p-1.5">
            {dashboardHref ? (
              <Link
                href={dashboardHref}
                role="menuitem"
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#D41F2D]/10 hover:text-[#5FA8E8] ${focusRing}`}
              >
                <LayoutDashboard size={16} />
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href={ORDERS_HREF}
                  role="menuitem"
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#D41F2D]/10 hover:text-[#5FA8E8] ${focusRing}`}
                >
                  <ClipboardList size={16} />
                  My orders
                </Link>

                <Link
                  href={REQUESTS_HREF}
                  role="menuitem"
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#D41F2D]/10 hover:text-[#5FA8E8] ${focusRing}`}
                >
                  <CarFront size={16} />
                  My sell / trade requests
                </Link>
              </>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-200 transition-colors hover:bg-[#D41F2D]/10 hover:text-[#FF5C68] ${focusRing}`}
            >
              <LogOut size={16} />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
