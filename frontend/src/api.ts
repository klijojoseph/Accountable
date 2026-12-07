import { accessToken, signOut } from "./auth/supabase";

/** Calls to the backend's JSON API, and the shapes it returns. */

export class ApiError extends Error {
  code: string;
  fields: Record<string, string>;

  constructor(code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

/** Headers for a call: the JSON content type when there is a body, and the signed-in person's token. */
async function requestHeaders(hasBody: boolean): Promise<Record<string, string> | undefined> {
  const headers: Record<string, string> = {};
  if (hasBody) headers["Content-Type"] = "application/json";
  const token = await accessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return Object.keys(headers).length > 0 ? headers : undefined;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: await requestHeaders(body !== undefined),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // The token has expired or been revoked: the sign-in screen takes over.
    if (response.status === 401) await signOut();
    const error = data?.error;
    throw new ApiError(error?.code ?? "error", error?.message ?? "Something went wrong.", error?.fields ?? {});
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityKind = "note" | "call" | "email" | "stage_change";

/** Who added a record and who last changed it: the signed-in email address, or null for sample data. */
export interface Audit {
  created_by: string | null;
  updated_by: string | null;
}

export interface Organization extends Audit {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface OrganizationRow extends Organization {
  contacts_count: number;
  deals_count: number;
}

export interface OrganizationDetail extends Organization {
  contacts: { id: number; name: string; job_title: string | null; status: ContactStatus }[];
  deals: Deal[];
}

export interface Contact extends Audit {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: ContactStatus;
  organization_id: number | null;
  organization_name: string | null;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
}

export interface NamedRef {
  id: number;
  name: string;
}

export interface Deal extends Audit {
  id: number;
  name: string;
  stage: Stage;
  position: number;
  organization: NamedRef | null;
  main_contact: NamedRef | null;
  value_cents: number;
  probability: number;
  expected_cents: number;
  expected_close_date: string | null;
  actual_close_date: string | null;
  is_open: boolean;
  is_late: boolean;
}

export interface Activity extends Audit {
  id: number;
  kind: ActivityKind;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  is_done: boolean;
  contact_id: number | null;
  deal_id: number | null;
  from_stage: string | null;
  to_stage: string | null;
}

export interface Impact {
  unlinks: { record: string; count: number }[];
  removes: { record: string; count: number }[];
}

export interface PipelineColumn {
  stage: Stage;
  probability: number;
  count: number;
  value_cents: number;
  expected_cents: number | null;
  deals: Deal[];
}

export interface Pipeline {
  columns: PipelineColumn[];
  open: { count: number; value_cents: number; expected_cents: number };
}

export interface RecordRef {
  type: "deal" | "contact";
  id: number;
  name: string | null;
}

export interface FollowUp {
  id: number;
  description: string;
  follow_up_date: string;
  days_from_today: number;
  record: RecordRef;
}

export interface RecentActivity {
  id: number;
  kind: ActivityKind;
  description: string;
  occurred_at: string;
  from_stage: string | null;
  to_stage: string | null;
  record: RecordRef;
}

export interface Dashboard {
  kpis: {
    won_this_year: { count: number; value_cents: number };
    open: { count: number; value_cents: number; expected_cents: number };
    follow_ups: { overdue: number; upcoming: number };
  };
  won_by_month: { month: string; label: string; count: number; value_cents: number }[];
  funnel: { stage: Stage; value_cents: number }[];
  follow_ups: { overdue: FollowUp[]; upcoming: FollowUp[] };
  recent: RecentActivity[];
}
