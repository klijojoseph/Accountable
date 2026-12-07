import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity, Deal } from "../api";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { activity, contact, deal, organization } from "../testing/fixtures";

const website: Deal = deal({
  id: 1,
  name: "Website rebuild",
  stage: "Proposal",
  probability: 50,
  value_cents: 1_000_000,
  expected_cents: 500_000,
  expected_close_date: "2026-12-31",
  is_late: true,
  organization: { id: 4, name: "Acme" },
  main_contact: { id: 5, name: "Ada Lovelace" },
});

const timeline: Activity[] = [
  activity({
    id: 1,
    kind: "stage_change",
    deal_id: 1,
    description: "Moved to Proposal",
    from_stage: "New",
    to_stage: "Proposal",
  }),
  activity({
    id: 2,
    kind: "call",
    deal_id: 1,
    description: "Pricing call",
    follow_up_date: "2000-01-01",
    is_done: false,
  }),
  activity({
    id: 3,
    kind: "email",
    deal_id: 1,
    description: "Sent the deck",
    follow_up_date: "2099-01-01",
    is_done: true,
  }),
];

function mockDealPage(extra: Record<string, unknown> = {}) {
  return mockApi({
    "GET /api/deals/1": website,
    "GET /api/deals/1/timeline": timeline,
    "GET /api/organizations": [organization({ id: 4, name: "Acme" })],
    "GET /api/contacts": [contact({ id: 5, name: "Ada Lovelace" })],
    ...extra,
  });
}

describe("DealPage", () => {
  it("shows the deal's figures, its links and the late flag", async () => {
    mockDealPage();
    renderApp("/deals/1");
    expect(await screen.findByRole("heading", { name: /Website rebuild/ })).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("Proposal")).toBeInTheDocument();
    expect(screen.getByText("$10,000")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("$5,000")).toBeInTheDocument();
    expect(screen.getByText("Dec 31, 2026")).toBeInTheDocument();
    expect(screen.getByText("Not closed yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/4");
    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/5");
  });

  it("shows the closed date, and blanks, for a deal with none of the links or dates", async () => {
    mockApi({
      "GET /api/deals/2": deal({
        id: 2,
        name: "Quiet deal",
        actual_close_date: "2026-11-01",
        is_open: false,
        stage: "Won",
      }),
      "GET /api/deals/2/timeline": [],
      "GET /api/organizations": [],
      "GET /api/contacts": [],
    });
    renderApp("/deals/2");
    expect(await screen.findByRole("heading", { name: /Quiet deal/ })).toBeInTheDocument();
    expect(screen.getByText("Nov 1, 2026")).toBeInTheDocument();
    expect(screen.getAllByText("None")).toHaveLength(3);
    expect(
      screen.getByText("Nothing logged yet. Log a note, call or email to start the timeline."),
    ).toBeInTheDocument();
  });

  it("shows a loading message, then says when the deal cannot be found", async () => {
    mockApi({ "GET /api/deals/9": apiError(404, "not_found", "Deal not found.") });
    renderApp("/deals/9");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByText("This deal could not be found.")).toBeInTheDocument();
  });

  it("shows stage changes without edit controls, and marks follow-ups overdue or done", async () => {
    mockDealPage();
    renderApp("/deals/1");
    expect(await screen.findByText("Stage change")).toBeInTheDocument();
    expect(screen.getByText("Moved to Proposal")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reopen" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark done" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);
  });

  it("marks a follow-up done", async () => {
    const requests = mockDealPage({ "PATCH /api/activities/2": activity({ id: 2, is_done: true }) });
    renderApp("/deals/1");
    await userEvent.click(await screen.findByRole("button", { name: "Mark done" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({ method: "PATCH", url: "/api/activities/2", body: { is_done: true } }),
      ),
    );
  });

  it("deletes an activity after confirming", async () => {
    const requests = mockDealPage({ "DELETE /api/activities/2": null });
    renderApp("/deals/1");
    const item = (await screen.findByText("Pricing call")).closest(".timeline-item") as HTMLElement;
    await userEvent.click(within(item).getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this activity?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete activity" }));
    await waitFor(() =>
      expect(requests).toContainEqual(expect.objectContaining({ method: "DELETE", url: "/api/activities/2" })),
    );
  });

  it("edits the deal, changing only its probability", async () => {
    const requests = mockDealPage({ "PATCH /api/deals/1": { ...website, probability: 40 } });
    renderApp("/deals/1");
    await userEvent.click(await screen.findByRole("button", { name: "Edit deal" }));
    const dialog = screen.getByRole("dialog", { name: "Edit deal" });
    const probability = within(dialog).getByLabelText(/Probability of close/);
    await userEvent.clear(probability);
    await userEvent.type(probability, "40");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "PATCH",
          url: "/api/deals/1",
          body: expect.objectContaining({ probability: 40 }),
        }),
      ),
    );
  });
});
