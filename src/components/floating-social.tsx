"use client";

import Link from "next/link";
import { Phone } from "lucide-react";
import { usePathname } from "next/navigation";

const FACEBOOK_URL = "https://www.facebook.com/share/18AHtg3PMf/";
const MESSENGER_URL = "https://m.me/bossautoexchange";
const INSTAGRAM_URL = "https://www.instagram.com/boss.autoexchange";
const TIKTOK_URL = "https://www.tiktok.com/@boss.autoexchange";
const PHONE_NUMBER = "+639060218568"; // 0906 021 8568

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

// lucide-react no longer ships brand/logo icons, so these are inline SVGs.
interface BrandIconProps {
  size?: number;
  className?: string;
}

function FacebookIcon({ size = 18, className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M22 12.06C22 6.51 17.52 2 12 2S2 6.51 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.58v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
    </svg>
  );
}

function MessengerIcon({ size = 18, className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.652V24l4.088-2.242c1.092.3 2.246.464 3.443.464 6.627 0 12-4.974 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z" />
    </svg>
  );
}

function InstagramIcon({ size = 18, className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon({ size = 18, className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

export interface FloatingSocialProps {
  facebookHref?: string;
  messengerHref?: string;
  instagramHref?: string;
  tiktokHref?: string;
  phone?: string;
}

interface SocialLink {
  name: string;
  href: string;
  icon: React.ElementType;
  bg: string;
  glow: string;
}

export default function FloatingSocial({
  facebookHref = FACEBOOK_URL,
  messengerHref = MESSENGER_URL,
  instagramHref = INSTAGRAM_URL,
  tiktokHref = TIKTOK_URL,
  phone = PHONE_NUMBER,
}: FloatingSocialProps) {
  const pathname = usePathname() ?? "";

  // Hide floating social buttons on all admin pages
  if (pathname.startsWith("/admin")) {
    return null;
  }

  const links: SocialLink[] = [
    {
      name: "Facebook",
      href: facebookHref,
      icon: FacebookIcon,
      bg: "bg-[#1877F2]",
      glow: "shadow-[0_0_18px_rgba(24,119,242,0.55)]",
    },
    {
      name: "Messenger",
      href: messengerHref,
      icon: MessengerIcon,
      bg: "bg-gradient-to-tr from-[#00B2FF] to-[#006AFF]",
      glow: "shadow-[0_0_18px_rgba(0,132,255,0.55)]",
    },
    {
      name: "Instagram",
      href: instagramHref,
      icon: InstagramIcon,
      bg: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]",
      glow: "shadow-[0_0_18px_rgba(221,42,123,0.55)]",
    },
    {
      name: "TikTok",
      href: tiktokHref,
      icon: TikTokIcon,
      bg: "bg-black ring-1 ring-white/20",
      glow: "shadow-[0_0_18px_rgba(37,244,238,0.45)]",
    },
    {
      name: "Call Us",
      href: `tel:${phone}`,
      icon: Phone,
      bg: "bg-[#2563EB]",
      glow: "shadow-[0_0_18px_rgba(37,99,235,0.55)]",
    },
  ];

  return (
    // FIX: on phones it sits at the bottom-right, above the sticky price bar
    // (and the iPhone home indicator). From sm: up it is vertically centered
    // like before.
    <div
      data-hide-on-mobile-menu
      aria-label="Contact us"
      className="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] right-3 z-40 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2"
    >
      {/* Connecting line */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#D41F2D]/40 to-transparent" />

      {/* FIX: tighter padding and gaps on phones so it covers less */}
      <div className="flex flex-col items-center gap-2 rounded-full border border-white/10 bg-[#040E21]/40 p-1.5 backdrop-blur-md sm:gap-3 sm:p-2">
        {links.map((link) => {
          const Icon = link.icon;

          return (
            <Link
              key={link.name}
              href={link.href}
              target={link.href.startsWith("http") ? "_blank" : undefined}
              rel={
                link.href.startsWith("http") ? "noopener noreferrer" : undefined
              }
              aria-label={link.name}
              // FIX: h-9 w-9 on phones (was h-10 w-10)
              className={`group relative flex h-9 w-9 items-center justify-center rounded-full text-white transition-transform duration-300 hover:scale-110 sm:h-11 sm:w-11 ${link.bg} ${link.glow} ${focusRing}`}
            >
              <Icon size={18} strokeWidth={2.25} className="sm:h-5 sm:w-5" />

              {/* Tooltip */}
              <span className="pointer-events-none absolute right-full mr-3 translate-x-1 whitespace-nowrap rounded-md border border-white/10 bg-[#040E21] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-[0_10px_30px_rgba(0,0,0,0.35)] transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                {link.name}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
