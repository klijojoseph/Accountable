import type { Activity, Contact, Deal, Organization, Pipeline, Stage } from "../api";
import { columnTotals, openTotals } from "../board";
import { STAGES } from "../stages";

export function organization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Acme",
    website: null,
    industry: null,
    notes: null,
    created_by: null,
    updated_by: null,
    ...overrides,
  };
}

export function contact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: "Ada Lovelace",
    email: null,
    phone: null,
    job_title: null,
    status: "lead",
    organization_id: null,
    organization_name: null,
    created_by: null,
    updated_by: null,
    ...overrides,
  };
}

export function deal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "Website rebuild",
    stage: "New",
    position: 0,
    organization: null,
    main_contact: null,
    value_cents: 1_000_000,
    probability: 10,
    expected_cents: 100_000,
    expected_close_date: null,
    actual_close_date: null,
    is_open: true,
    is_late: false,
    created_by: null,
    updated_by: null,
    ...overrides,
  };
}

export function activity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 1,
    kind: "note",
    description: "Sent the proposal",
    occurred_at: "2026-12-03T14:15:00",
    follow_up_date: null,
    is_done: false,
    contact_id: null,
    deal_id: null,
    from_stage: null,
    to_stage: null,
    created_by: null,
    updated_by: null,
    ...overrides,
  };
}

/** A pipeline whose column and open totals are worked out the same way the server does. */
export function pipelineOf(deals: Deal[]): Pipeline {
  const columns = STAGES.map((info) => {
    const inStage = deals.filter((d) => d.stage === info.name);
    return {
      stage: info.name as Stage,
      probability: info.probability,
      deals: inStage,
      ...columnTotals(info.name, inStage, info.probability),
    };
  });
  return { columns, open: openTotals(columns) };
}

export const EMPTY_DASHBOARD = {
  kpis: {
    won_this_year: { count: 0, value_cents: 0 },
    open: { count: 0, value_cents: 0, expected_cents: 0 },
    follow_ups: { overdue: 0, upcoming: 0 },
  },
  won_by_month: [],
  funnel: [],
  follow_ups: { overdue: [], upcoming: [] },
  recent: [],
};

export const NO_IMPACT = { unlinks: [], removes: [] };
