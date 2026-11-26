import { apiRequest, type Vehicle } from "@/lib/api";

export type PartnerInquiryStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "won"
  | "lost";

export interface PartnerInquiry {
  id: number;
  customer_name: string;
  email: string | null;
  phone: string;
  notes: string | null;
  status: PartnerInquiryStatus;
  vehicle_id: number | null;
  vehicle: { id: number; name: string; year: string } | null;
  created_at: string;
}

export interface PartnerActivity {
  id: string;
  type: "inquiry" | "order" | "trade" | "test_drive";
  title: string;
  detail: string;
  status: string;
  created_at: string;
}

export interface PartnerDashboardData {
  stats: {
    inquiries: number;
    open_inquiries: number;
    closed_deals: number;
    orders: number;
  };
  activities: PartnerActivity[];
}

export interface PaginatedPartnerInquiries {
  data: PartnerInquiry[];
  current_page: number;
  last_page: number;
  total: number;
}

export const fetchPartnerDashboard = (options?: { signal?: AbortSignal }) =>
  apiRequest<{ data: PartnerDashboardData }>("/partner/dashboard", {
    signal: options?.signal,
    revalidate: 0,
  });

export function fetchPartnerInquiries(params: {
  page?: number;
  search?: string;
  status?: PartnerInquiryStatus | "";
  signal?: AbortSignal;
}) {
  const query = new URLSearchParams();
  query.set("per_page", "8");
  if (params.page) query.set("page", String(params.page));
  if (params.search) query.set("search", params.search);
  if (params.status) query.set("status", params.status);

  return apiRequest<PaginatedPartnerInquiries>(
    `/partner/inquiries?${query.toString()}`,
    { signal: params.signal, revalidate: 0 },
  );
}

export const createPartnerInquiry = (payload: {
  customer_name: string;
  email: string;
  phone: string;
  vehicle_id: number | null;
  notes: string;
}) =>
  apiRequest<{ data: PartnerInquiry }>("/partner/inquiries", {
    method: "POST",
    body: payload,
  });

export const updatePartnerInquiryStatus = (
  id: number,
  status: PartnerInquiryStatus,
) =>
  apiRequest<{ data: PartnerInquiry }>(`/partner/inquiries/${id}`, {
    method: "PATCH",
    body: { status },
  });

export const fetchPartnerInventory = (options?: { signal?: AbortSignal }) =>
  apiRequest<{ data: Vehicle[] }>("/partner/inventory", {
    signal: options?.signal,
    revalidate: 0,
  });
