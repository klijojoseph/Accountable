import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity, ContactDetail } from "../api";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { activity, contact, deal } from "../testing/fixtures";

const ada: ContactDetail = {
  ...contact({
    id: 1,
    name: "Ada Lovelace",
    job_title: "CTO",
    status: "customer",
    email: "ada@example.com",
    phone: "555-0100",
    organization_id: 4,
    organization_name: "Acme",
  }),
  deals: [deal({ id: 9, name: "Platform deal" })],
};

const timeline: Activity[] = [
  activity({ id: 1, contact_id: 1, description: "Sent the proposal", follow_up_date: "2026-01-01" }),
];

describe("ContactPage", () => {
  it("shows the contact's details, deals and timeline", async () => {
    mockApi({ "GET /api/contacts/1": ada, "GET /api/contacts/1/timeline": timeline });
    renderApp("/contacts/1");
    expect(await screen.findByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(screen.getByText("CTO")).toBeInTheDocument();
    expect(screen.getByText("customer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/4");
    expect(screen.getByRole("link", { name: "ada@example.com" })).toHaveAttribute("href", "mailto:ada@example.com");
    expect(screen.getByText("555-0100")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Platform deal" })).toHaveAttribute("href", "/deals/9");
    expect(await screen.findByText("Sent the proposal")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark done" })).toBeInTheDocument();
    expect(screen.getByText("Follow up Jan 1, 2026")).toBeInTheDocument();
  });

  it("fills in the blanks for a contact with no organization, email, phone or title", async () => {
    mockApi({
      "GET /api/contacts/2": { ...contact({ id: 2, name: "Grace Hopper" }), deals: [] },
      "GET /api/contacts/2/timeline": [],
    });
    renderApp("/contacts/2");
    expect(await screen.findByRole("heading", { name: "Grace Hopper" })).toBeInTheDocument();
    expect(screen.getByText("No job title yet.")).toBeInTheDocument();
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.getAllByText("None")).toHaveLength(2);
    expect(
      screen.getByText("Nothing logged yet. Log a note, call or email to start the timeline."),
    ).toBeInTheDocument();
    expect(screen.getByText("No deals with this contact yet.")).toBeInTheDocument();
  });

  it("says when the contact cannot be found", async () => {
    mockApi({ "GET /api/contacts/9": apiError(404, "not_found", "Contact not found.") });
    renderApp("/contacts/9");
    expect(await screen.findByText("This contact could not be found.")).toBeInTheDocument();
  });

  it("edits the contact", async () => {
    const requests = mockApi({
      "GET /api/contacts/1": ada,
      "GET /api/contacts/1/timeline": [],
      "GET /api/organizations": [],
      "PATCH /api/contacts/1": ada,
    });
    renderApp("/contacts/1");
    await userEvent.click(await screen.findByRole("button", { name: "Edit contact" }));
    const dialog = screen.getByRole("dialog", { name: "Edit contact" });
    await userEvent.clear(within(dialog).getByLabelText("Job title"));
    await userEvent.type(within(dialog).getByLabelText("Job title"), "Founder");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "PATCH",
          url: "/api/contacts/1",
          body: expect.objectContaining({ job_title: "Founder", organization_id: 4 }),
        }),
      ),
    );
  });

  it("logs a call on the timeline", async () => {
    const requests = mockApi({
      "GET /api/contacts/1": ada,
      "GET /api/contacts/1/timeline": [],
      "POST /api/activities": activity({ id: 2, kind: "call", contact_id: 1 }),
    });
    renderApp("/contacts/1");
    await userEvent.click(await screen.findByRole("button", { name: "Log activity" }));
    const dialog = screen.getByRole("dialog", { name: "Log activity" });
    await userEvent.selectOptions(within(dialog).getByLabelText("Type"), "call");
    await userEvent.type(within(dialog).getByLabelText("Description"), "Discussed renewal");
    await userEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/activities",
          body: expect.objectContaining({ kind: "call", description: "Discussed renewal", contact_id: 1 }),
        }),
      ),
    );
  });
});
