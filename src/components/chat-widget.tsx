"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bot, Headphones, MessageCircle, Send, User, X } from "lucide-react";
import {
  apiRequest,
  fetchVehicle,
  fetchVehicles,
  hasPrice,
  MEDIA_BASE_URL,
  resolveMediaUrl,
  type ApiError,
  type Vehicle,
} from "@/lib/api";

const BUSINESS_NAME = "Boss Auto Exchange";
const FACEBOOK_URL = "https://www.facebook.com/bossautoexchange";
const FACEBOOK_SHARE_URL = "https://www.facebook.com/share/18AHtg3PMf/";
const ADDRESS = "L7, B132, Arellano cor. Diokno St., Muntinlupa City";
const WAZE_URL =
  "https://ul.waze.com/ul?place=ChIJh6DE-wbRlzMR8crkpn5J1lc&ll=14.38929200%2C121.01084690&navigate=yes&utm_campaign=live_map&utm_source=waze_website&utm_medium=lm_share_location";

const STORAGE_KEY = "bae_chat_uuid";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D41F2D]";

type Mode = "bot" | "form" | "live";

interface ChatMessage {
  id: string;
  role: "bot" | "user" | "agent";
  text: string;
  serverId?: number;
  vehicleDetails?: Vehicle;
  linkHref?: string;
  linkLabel?: string;
}

interface ServerMessage {
  id: number;
  sender: "customer" | "agent";
  body: string;
  created_at: string;
}

const QUICK_REPLIES = [
  "Vehicle Price",
  "Financing Computation",
  "Schedule Test Drive",
  "Waze Location",
  "Talk to an Agent",
];

const WELCOME_TEXT = `Hi there! 👋 I'm the ${BUSINESS_NAME} assistant. Ask me about buying, selling, or financing a car.`;
const VEHICLE_PRICE_TEXT =
  "Looking for your next vehicle? 🚗 Select a car from our available inventory below to view its pricing details.";
const VEHICLE_PRICE_DETAILS_TEXT =
  "Here are the pricing details for your selected vehicle. Would you like to know more about its financing options or explore other available vehicles?";

type VehicleFlow = "idle" | "selection" | "details";

function fromServer(m: ServerMessage): ChatMessage {
  return {
    id: `s-${m.id}`,
    serverId: m.id,
    role: m.sender === "agent" ? "agent" : "user",
    text: m.body,
  };
}

function readSavedUuid(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveUuid(value: string | null) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked: chat still works for this visit
  }
}

const BOT_RULES: { keywords: string[]; reply: string }[] = [
  {
    keywords: ["thank", "thanks", "thank you", "appreciate"],
    reply: "You're welcome! Is there anything else I can help you with?",
  },
  {
    keywords: ["goodbye", "bye", "see you"],
    reply: "Thanks for chatting with us! Feel free to message again if you have any questions.",
  },
  {
    keywords: ["financing", "finance", "loan", "installment", "monthly payment", "amortization"],
    reply: 'You can view a financing computation from a vehicle’s page. First tap "Vehicle Price" and choose a vehicle, then open its page to use the financing calculator. For current financing terms, tap "Talk to an Agent" so our team can assist.',
  },
  {
    keywords: ["price", "prices", "pricing", "cost", "how much"],
    reply: 'Vehicle prices are listed with our current inventory. Tap "Vehicle Price" to see available vehicles and their latest prices.',
  },
  {
    keywords: ["test drive", "test-drive", "schedule", "booking", "book"],
    reply: 'You can book a test drive by choosing an available vehicle and selecting an available date and time on our Test Drive page.',
  },
  {
    keywords: ["sell", "trade", "trade-in", "sell my car"],
    reply: "If you’d like to sell or trade in your vehicle, submit its details through our Sell / Trade page and our team can follow up.",
  },
  {
    keywords: ["waze"],
    reply: "Tap below to navigate to our location in Waze.",
  },
  {
    keywords: ["where", "location", "address", "visit", "directions"],
    reply: `You can find us at ${ADDRESS}. Please message us on Facebook to confirm our current hours before visiting.`,
  },
  {
    keywords: ["hours", "hour", "open", "opening time", "business hours"],
    reply: `Please message us on our Facebook page (${FACEBOOK_URL}) to confirm our current hours before visiting.`,
  },
  {
    keywords: ["cash", "payment method", "payment options", "pay", "payment"],
    reply: 'Cash is an available checkout option. Choosing Cash submits your reservation and then takes you to test-drive scheduling. For other payment or financing questions, tap "Talk to an Agent".',
  },
  {
    keywords: ["contact", "facebook", "message", "call", "phone", "agent", "human", "representative"],
    reply: `You can message us on Facebook at ${FACEBOOK_URL}, or tap "Talk to an Agent" to leave a message for our team.`,
  },
  {
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"],
    reply: "Hi! 👋 I can help with available vehicles, pricing, financing, test drives, selling or trading in a vehicle, and our location. What would you like to know?",
  },
];

const FALLBACK_REPLY =
  'Thanks for your message! I may not have understood your question. I can help with available vehicles, prices, financing, test drives, selling or trading in a vehicle, and our location. You can also tap one of the quick replies or "Talk to an Agent" for help from our team.';

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function matchesKeyword(text: string, keyword: string): boolean {
  const phrase = escapeRegExp(keyword.toLowerCase()).replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${phrase}([^a-z0-9]|$)`, "i").test(text);
}

function getBotReply(message: string): string {
  const text = message.toLowerCase();
  const mentionsVehicleType =
    /\b(vehicle|vehicles|car|cars|sedan|sedans|suv|suvs|pickup|pickups|truck|trucks|van|vans|hatchback|hatchbacks)\b/.test(
      text,
    );
  const asksAboutInventory =
    mentionsVehicleType &&
    /\b(available|availability|list|show|have|stock|inventory|what|which|any|looking for|want|find|buy|price|prices|pricing)\b/.test(
      text,
    );
  const asksAboutFinancing =
    /\b(financing|finance|loan|installment|monthly payment|amortization)\b/.test(
      text,
    );

  if (asksAboutInventory && !asksAboutFinancing) {
    return 'Thanks for reaching out! Tap "Vehicle Price" to view the latest available vehicles and their prices. You can browse the inventory to find sedans and other vehicle types. Tap "Talk to an Agent" if you\'d like a person from our team to reply. Anything specific I can help you with in the meantime?';
  }

  for (const rule of BOT_RULES) {
    if (rule.keywords.some((keyword) => matchesKeyword(text, keyword))) {
      return rule.reply;
    }
  }

  return FALLBACK_REPLY;
}

export default function ChatWidget() {
  const pathname = usePathname();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [input, setInput] = useState("");

  const [mode, setMode] = useState<Mode>("bot");
  const [uuid, setUuid] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "bot", text: WELCOME_TEXT },
  ]);
  const [vehicleFlow, setVehicleFlow] = useState<VehicleFlow>("idle");
  const [availableVehicles, setAvailableVehicles] = useState<Vehicle[]>([]);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(false);
  const [isSubmittingVehicle, setIsSubmittingVehicle] = useState(false);
  const [vehicleError, setVehicleError] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef(0);
  const isOpenRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Resume an earlier live chat from this browser.
  useEffect(() => {
    const saved = readSavedUuid();
    if (!saved) return;
    setUuid(saved);
    setMode("live");
    setMessages([
      {
        id: "welcome-live",
        role: "bot",
        text: "Welcome back! Your conversation with our team is below.",
      },
    ]);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isTyping, isOpen, mode, closed]);

  // Fetch new messages and the chat status from the server.
  const poll = useCallback(async () => {
    if (!uuid) return;

    try {
      const data = await apiRequest<{
        messages: ServerMessage[];
        status?: "open" | "closed";
      }>(`/chat/conversations/${uuid}/messages?after=${lastIdRef.current}`, {
        headers: { "Cache-Control": "no-cache" },
      });

      // Always sync the status, even when there are no new messages.
      if (data.status) setClosed(data.status === "closed");

      if (!data.messages.length) return;

      lastIdRef.current = Math.max(
        lastIdRef.current,
        ...data.messages.map((m) => m.id),
      );

      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.serverId));
        const fresh = data.messages
          .filter((m) => !known.has(m.id))
          .map(fromServer);
        return fresh.length ? [...prev, ...fresh] : prev;
      });

      if (
        data.messages.some((m) => m.sender === "agent") &&
        !isOpenRef.current
      ) {
        setHasUnread(true);
      }
    } catch (err) {
      // Conversation no longer exists: go back to the bot.
      if ((err as ApiError).status === 404) {
        saveUuid(null);
        lastIdRef.current = 0;
        setUuid(null);
        setClosed(false);
        setMode("bot");
      }
      // Any other error is a network hiccup: try again on the next tick.
    }
  }, [uuid]);

  // Poll every 4s while the panel is open, every 15s while closed.
  useEffect(() => {
    if (mode !== "live" || !uuid) return;

    poll();

    const timer = window.setInterval(
      () => {
        if (!document.hidden) poll();
      },
      isOpen ? 4000 : 15000,
    );

    return () => window.clearInterval(timer);
  }, [mode, uuid, isOpen, poll]);

  const handleOpen = () => {
    setIsOpen(true);
    setHasUnread(false);
  };

  // Leave the vehicle price flow: hides the search panel and the
  // "Financing Computation" / "View Other Vehicles" buttons.
  const endVehicleFlow = () => {
    setVehicleFlow("idle");
    setSelectedVehicle(null);
    setAvailableVehicles([]);
    setVehicleSearch("");
    setVehicleError("");
  };

  const loadAvailableVehicles = async () => {
    setIsLoadingVehicles(true);
    setVehicleError("");
    try {
      const { data } = await fetchVehicles();
      setAvailableVehicles(
        data.filter((vehicle) => vehicle.status === "available" && vehicle.stock > 0),
      );
    } catch (err) {
      setVehicleError(
        (err as ApiError).message ||
        "We couldn't load available vehicles. Please try again.",
      );
    } finally {
      setIsLoadingVehicles(false);
    }
  };

  const openVehicleSelection = async (
    action: "Vehicle Price" | "View Other Vehicles" | "Financing Computation",
  ) => {
    const assistantText =
      action === "Financing Computation"
        ? "Choose an available vehicle below to continue to its financing computation."
        : VEHICLE_PRICE_TEXT;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: action },
      { id: crypto.randomUUID(), role: "bot", text: assistantText },
    ]);
    setVehicleFlow("selection");
    setSelectedVehicle(null);
    setVehicleSearch("");
    await loadAvailableVehicles();
  };

  const showVehicleDetails = async (vehicleId: number) => {
    if (isSubmittingVehicle) return;

    setIsSubmittingVehicle(true);
    setVehicleError("");
    try {
      const { data: vehicle } = await fetchVehicle(vehicleId);
      if (vehicle.status !== "available" || vehicle.stock <= 0) {
        const { data } = await fetchVehicles();
        setAvailableVehicles(
          data.filter((item) => item.status === "available" && item.stock > 0),
        );
        setVehicleError(
          "That vehicle is no longer available. Please choose another vehicle from the updated list.",
        );
        setVehicleFlow("selection");
        return;
      }

      setSelectedVehicle(vehicle);
      setVehicleFlow("details");
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "bot",
          text: "",
          vehicleDetails: vehicle,
        },
        {
          id: crypto.randomUUID(),
          role: "bot",
          text: VEHICLE_PRICE_DETAILS_TEXT,
        },
      ]);
    } catch (err) {
      setVehicleError(
        (err as ApiError).message ||
        "We couldn't retrieve the latest vehicle details. Please try again.",
      );
    } finally {
      setIsSubmittingVehicle(false);
    }
  };

  const openFinancingComputation = (vehicle: Vehicle) => {
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: "user",
        text: "Financing Computation",
      },
    ]);
    router.push(`/showroom/car/${vehicle.id}#financing-calculator`);
  };

  const sendBotMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Customer moved on from the vehicle flow: hide its controls.
    endVehicleFlow();

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: trimmed },
    ]);
    setInput("");
    setIsTyping(true);

    window.setTimeout(
      () => {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "bot",
            text: getBotReply(trimmed),
            ...(trimmed.toLowerCase().includes("waze")
              ? { linkHref: WAZE_URL, linkLabel: "Open in Waze" }
              : trimmed.toLowerCase().includes("test drive") ||
                  trimmed.toLowerCase().includes("book") ||
                  trimmed.toLowerCase().includes("schedule")
                ? {
                    linkHref: "/test-drive",
                    linkLabel: "Schedule a Test Drive",
                  }
                : trimmed.toLowerCase().includes("sell") ||
                    trimmed.toLowerCase().includes("trade")
                  ? {
                      linkHref: "/sell-trade",
                      linkLabel: "Sell / Trade",
                    }
                : ["where", "location", "address", "visit"].some((term) =>
                      trimmed.toLowerCase().includes(term),
                    )
                  ? {
                      linkHref: FACEBOOK_SHARE_URL,
                      linkLabel: "Facebook",
                    }
              : {}),
          },
        ]);
        setIsTyping(false);
      },
      700 + Math.random() * 500,
    );
  };

  const sendLiveMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !uuid || closed) return;

    const tempId = crypto.randomUUID();

    setMessages((prev) => [
      ...prev,
      { id: tempId, role: "user", text: trimmed },
    ]);
    setInput("");

    try {
      const { message } = await apiRequest<{ message: ServerMessage }>(
        `/chat/conversations/${uuid}/messages`,
        { method: "POST", body: { body: trimmed } },
      );

      // If polling already added this message, drop the optimistic copy.
      setMessages((prev) =>
        prev.some((m) => m.serverId === message.id)
          ? prev.filter((m) => m.id !== tempId)
          : prev.map((m) =>
            m.id === tempId ? { ...m, serverId: message.id } : m,
          ),
      );
    } catch (err) {
      const status = (err as ApiError).status;

      // Chat was closed by the team: lock the widget.
      if (status === 409) {
        setClosed(true);
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        return;
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        {
          id: crypto.randomUUID(),
          role: "bot",
          text: "Your message didn't send. Please check your connection and try again.",
        },
      ]);
    }
  };

  const openForm = (initialMessage?: string) => {
    const lastUserText = [...messages]
      .reverse()
      .find((m) => m.role === "user")?.text;

    // Moving to the agent form also leaves the vehicle flow.
    endVehicleFlow();

    setForm((f) => ({
      ...f,
      message: f.message || initialMessage || lastUserText || "",
    }));
    setFormError("");
    setMode("form");
  };

  const startLive = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const name = form.name.trim();
    const contact = form.contact.trim();
    const message = form.message.trim();

    if (!name || !contact || !message) {
      setFormError("Please fill in your name, phone or email, and message.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const data = await apiRequest<{
        uuid: string;
        messages: ServerMessage[];
      }>("/chat/conversations", {
        method: "POST",
        body: { name, contact, message },
      });

      saveUuid(data.uuid);
      lastIdRef.current = Math.max(0, ...data.messages.map((m) => m.id));

      setUuid(data.uuid);
      setClosed(false);
      setMessages((prev) => [
        ...prev,
        ...data.messages.map(fromServer),
        {
          id: crypto.randomUUID(),
          role: "bot",
          text: "Thanks! Our team has your message and will reply here. You can close this chat and come back anytime.",
        },
      ]);
      setMode("live");
    } catch {
      setFormError("We couldn't start the chat. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  // Reset everything so the visitor can begin a fresh conversation.
  const startNewChat = () => {
    saveUuid(null);
    lastIdRef.current = 0;
    setUuid(null);
    setClosed(false);
    setInput("");
    setForm({ name: "", contact: "", message: "" });
    setFormError("");
    setMessages([{ id: "welcome", role: "bot", text: WELCOME_TEXT }]);
    setMode("bot");
    endVehicleFlow();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "live") sendLiveMessage(input);
    else sendBotMessage(input);
  };

  const handleQuickReply = (reply: string) => {
    if (reply === "Vehicle Price" || reply === "View Other Vehicles") {
      void openVehicleSelection(reply);
      return;
    }

    if (reply === "Financing Computation") {
      if (selectedVehicle) openFinancingComputation(selectedVehicle);
      else void openVehicleSelection(reply);
      return;
    }

    // Any other quick reply leaves the vehicle flow (handled in sendBotMessage).
    sendBotMessage(reply);
  };

  const talkToAgent = () => {
    // Build the message BEFORE the flow resets, since it uses selectedVehicle.
    const message = selectedVehicle
      ? `I'd like to speak with a sales representative about the ${selectedVehicle.year} ${selectedVehicle.name}.`
      : "I'd like to speak with a sales representative.";
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: "Talk to an Agent" },
    ]);
    openForm(message); // also calls endVehicleFlow()
  };

  // Hide chatbot on all admin pages
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const isLive = mode === "live";
  const isLocked = isLive && closed;
  const matchingVehicles = availableVehicles.filter((vehicle) =>
    [vehicle.name, vehicle.year, vehicle.type].some((value) =>
      (value ?? "").toLowerCase().includes(vehicleSearch.trim().toLowerCase()),
    ),
  );

  return (
    <div
      data-hide-on-mobile-menu
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6"
    >
      {/* Chat panel */}
      {isOpen && (
        <div className="flex h-[min(70vh,600px)] w-[min(92vw,420px)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#040E21] shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#071A38] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D41F2D] text-black">
                {isLive ? (
                  <Headphones size={18} strokeWidth={2.25} />
                ) : (
                  <Bot size={18} strokeWidth={2.25} />
                )}
              </div>

              <div className="leading-tight">
                <div className="text-sm font-semibold text-white">
                  {isLive
                    ? `${BUSINESS_NAME} Team`
                    : `${BUSINESS_NAME} Assistant`}
                </div>

                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isLocked ? "bg-zinc-500" : "bg-[#D41F2D]"
                      }`}
                  />
                  {isLocked
                    ? "Chat closed"
                    : isLive
                      ? "Live chat"
                      : "Online now"}
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setIsOpen(false)}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/5 hover:text-white ${focusRing}`}
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.map((message) =>
              message.vehicleDetails ? (
                <div
                  key={message.id}
                  className="flex items-end gap-2"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D41F2D]/15 text-[#5FA8E8]">
                    <Bot size={14} />
                  </div>
                  <div className="max-w-[85%] space-y-3 rounded-2xl rounded-bl-sm bg-white/[0.06] p-3 text-sm text-zinc-100">
                    <div className="flex gap-3">
                      {message.vehicleDetails.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(
                            message.vehicleDetails.image,
                            MEDIA_BASE_URL,
                          )}
                          alt=""
                          className="h-16 w-20 shrink-0 rounded-lg bg-white/5 object-cover"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-white">
                          {message.vehicleDetails.name}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {message.vehicleDetails.year} ·{" "}
                          {message.vehicleDetails.type}
                        </p>
                        <p className="mt-1 font-bold text-[#5FA8E8]">
                          {hasPrice(message.vehicleDetails)
                            ? message.vehicleDetails.price
                            : "Contact us for pricing"}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-300">
                      Financing computation is available on the vehicle page.
                      Please contact our team to confirm applicable payment
                      options.
                    </p>
                    <Link
                      href={`/showroom/car/${message.vehicleDetails.id}`}
                      className={`inline-flex rounded-full border border-[#D41F2D]/40 px-3 py-1.5 text-xs font-medium text-[#5FA8E8] transition-colors hover:bg-[#D41F2D]/20 ${focusRing}`}
                    >
                      View Vehicle
                    </Link>
                  </div>
                </div>
              ) : (
                <div
                  key={message.id}
                  className={`flex items-end gap-2 ${message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                >
                  {message.role !== "user" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D41F2D]/15 text-[#5FA8E8]">
                      {message.role === "agent" ? (
                        <Headphones size={14} />
                      ) : (
                        <Bot size={14} />
                      )}
                    </div>
                  )}

                  <div
                    className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${message.role === "user"
                      ? "rounded-br-sm bg-[#D41F2D] text-black"
                      : "rounded-bl-sm bg-white/[0.06] text-zinc-100"
                      }`}
                  >
                    {message.text}
                    <div>
                      {message.linkHref && (
                        message.linkHref.startsWith("/") ? (
                          <Link
                            href={message.linkHref}
                            className={`mt-2 inline-flex rounded-full border border-[#D41F2D]/40 px-3 py-1.5 text-xs font-medium text-[#5FA8E8] transition-colors hover:bg-[#D41F2D]/20 ${focusRing}`}
                          >
                            {message.linkLabel}
                          </Link>
                        ) : (
                          <a
                            href={message.linkHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`mt-2 inline-flex rounded-full border border-[#D41F2D]/40 px-3 py-1.5 text-xs font-medium text-[#5FA8E8] transition-colors hover:bg-[#D41F2D]/20 ${focusRing}`}
                          >
                            {message.linkLabel}
                          </a>
                        )
                      )}
                    </div>
                  </div>

                  {message.role === "user" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-300">
                      <User size={14} />
                    </div>
                  )}
                </div>
              ),
            )}

            {mode === "bot" && vehicleFlow === "selection" && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#071A38] p-3">
                <label
                  htmlFor="chat-vehicle-search"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Search for a vehicle...
                </label>
                <input
                  id="chat-vehicle-search"
                  type="search"
                  value={vehicleSearch}
                  onChange={(event) => setVehicleSearch(event.target.value)}
                  placeholder="Search for a vehicle..."
                  className={`w-full rounded-xl border border-white/10 bg-[#040E21]/70 px-3 py-2 text-sm text-white placeholder:text-zinc-500 ${focusRing}`}
                />

                {isLoadingVehicles ? (
                  <p role="status" className="text-sm text-zinc-400">
                    Loading available vehicles...
                  </p>
                ) : availableVehicles.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    No vehicles are currently available for sale.
                  </p>
                ) : matchingVehicles.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    No vehicles match your search.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {matchingVehicles.map((vehicle) => (
                      <button
                        key={vehicle.id}
                        type="button"
                        disabled={isSubmittingVehicle}
                        onClick={() => void showVehicleDetails(vehicle.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border border-white/10 bg-[#040E21]/50 p-2 text-left transition-colors hover:border-white/25 disabled:cursor-wait disabled:opacity-60 ${focusRing}`}
                      >
                        {vehicle.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveMediaUrl(vehicle.image, MEDIA_BASE_URL)}
                            alt=""
                            className="h-14 w-16 shrink-0 rounded-lg bg-white/5 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[10px] text-zinc-500">
                            No photo
                          </div>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">
                            {vehicle.name}
                          </span>
                          <span className="block text-xs text-zinc-400">
                            {vehicle.year} · {vehicle.type}
                          </span>
                          <span className="block text-sm font-semibold text-[#5FA8E8]">
                            {hasPrice(vehicle)
                              ? vehicle.price
                              : "Contact us for pricing"}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {vehicleError && (
                  <p role="alert" className="text-xs text-[#E8404B]">
                    {vehicleError}
                  </p>
                )}

                {isSubmittingVehicle && (
                  <p role="status" className="text-xs text-zinc-400">
                    Loading the latest vehicle details...
                  </p>
                )}
              </div>
            )}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-end gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D41F2D]/15 text-[#5FA8E8]">
                  <Bot size={14} />
                </div>

                <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-white/[0.06] px-4 py-3">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
                </div>
              </div>
            )}

            {/* Quick replies */}
            {mode === "bot" && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void openVehicleSelection(
                      vehicleFlow === "details"
                        ? "View Other Vehicles"
                        : "Vehicle Price",
                    )
                  }
                  className={`rounded-full border border-[#D41F2D]/40 bg-[#D41F2D]/10 px-3 py-1.5 text-xs font-medium text-[#5FA8E8] transition-colors hover:bg-[#D41F2D]/20 ${focusRing}`}
                >
                  {vehicleFlow === "details"
                    ? "View Other Vehicles"
                    : "Vehicle Price"}
                </button>
                {QUICK_REPLIES.map((reply) => (
                  reply === "Vehicle Price" ? null : (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => handleQuickReply(reply)}
                      className={`rounded-full border border-[#D41F2D]/40 bg-[#D41F2D]/10 px-3 py-1.5 text-xs font-medium text-[#5FA8E8] transition-colors hover:bg-[#D41F2D]/20 ${focusRing}`}
                    >
                      {reply}
                    </button>
                  )
                ))}
              </div>
            )}
          </div>

          {/* Agent handoff form */}
          {mode === "form" && (
            <form
              onSubmit={startLive}
              className="space-y-2.5 border-t border-white/10 bg-[#071A38] p-3"
            >
              <p className="text-xs text-zinc-400">
                Tell us how to reach you and what you need. Our team will reply
                in this chat.
              </p>

              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
                aria-label="Your name"
                maxLength={100}
                className={`w-full rounded-xl border border-white/10 bg-[#040E21]/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 ${focusRing}`}
              />

              <input
                type="text"
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                placeholder="Phone or email"
                aria-label="Phone or email"
                maxLength={150}
                className={`w-full rounded-xl border border-white/10 bg-[#040E21]/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 ${focusRing}`}
              />

              <textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="How can we help?"
                aria-label="Your message"
                rows={2}
                maxLength={1000}
                className={`w-full resize-none rounded-xl border border-white/10 bg-[#040E21]/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 ${focusRing}`}
              />

              {formError && (
                <p role="alert" className="text-xs text-[#E8404B]">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode("bot")}
                  className={`rounded-full px-3 py-2 text-xs text-zinc-400 transition-colors hover:text-white ${focusRing}`}
                >
                  Back to assistant
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`ml-auto rounded-full bg-[#D41F2D] px-4 py-2 text-sm font-semibold text-black transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
                >
                  {submitting ? "Starting..." : "Start chat"}
                </button>
              </div>
            </form>
          )}

          {/* Closed notice */}
          {isLocked && (
            <div className="space-y-2 border-t border-white/10 bg-[#071A38] p-3">
              <p className="text-xs text-zinc-400">
                This chat was closed by our team. Start a new chat if you still
                need help.
              </p>
              <button
                type="button"
                onClick={startNewChat}
                className={`w-full rounded-full bg-[#D41F2D] px-4 py-2 text-sm font-semibold text-black transition-all hover:brightness-110 ${focusRing}`}
              >
                Start a new chat
              </button>
            </div>
          )}

          {/* Input */}
          {mode !== "form" && !isLocked && (
            <div className="border-t border-white/10 bg-[#071A38]">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Type your message..."
                  aria-label="Type your message"
                  maxLength={1000}
                  className={`flex-1 rounded-full border border-white/10 bg-[#040E21]/40 px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 ${focusRing}`}
                />

                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!input.trim()}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D41F2D] text-black transition-all duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                >
                  <Send size={16} strokeWidth={2.25} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Toggle button */}
      <button
        type="button"
        aria-label={isOpen ? "Close chat" : "Open chat"}
        onClick={() => (isOpen ? setIsOpen(false) : handleOpen())}
        className={`relative flex h-14 w-14 items-center justify-center rounded-full bg-[#D41F2D] text-black shadow-[0_10px_30px_rgba(212,31,45,0.45)] transition-all duration-300 hover:scale-105 hover:shadow-[0_12px_35px_rgba(212,31,45,0.65)] ${focusRing}`}
      >
        {isOpen ? (
          <X size={24} strokeWidth={2.25} />
        ) : (
          <MessageCircle size={24} strokeWidth={2.25} />
        )}

        {hasUnread && !isOpen && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#D41F2D] ring-2 ring-[#040E21]">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#E8404B]" />
          </span>
        )}
      </button>
    </div>
  );
}