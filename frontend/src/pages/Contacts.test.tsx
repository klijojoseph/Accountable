import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Contact } from "../api";
import { mockApi, renderApp } from "../testing/harness";
import { contact, NO_IMPACT, organization } from "../testing/fixtures";

const ada: Contact = contact({
  id: 1,
  name: "Ada Lovelace",
  email: "ada@example.com",
  status: "customer",
  organization_name: "Acme",
});
const grace: Contact = contact({ id: 2, name: "Grace Hopper", status: "lead" });

async function rowFor(name: string) {
  return (await screen.findByRole("link", { name })).closest("tr") as HTMLElement;
}

describe("Contacts", () => {
  it("lists contacts, shows their organization, and filters them by search", async () => {
    mockApi({ "GET /api/contacts": [ada, grace] });
    renderApp("/contacts");
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/1");
    expect(screen.getByText("None")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search contacts" }), "ada@");
    expect(screen.queryByRole("link", { name: "Grace Hopper" })).not.toBeInTheDocument();
  });

  it("asks the server for only the contacts with the chosen status", async () => {
    const requests = mockApi({
      "GET /api/contacts": [ada, grace],
      "GET /api/contacts?status=lead": [grace],
    });
    renderApp("/contacts");
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await userEvent.click(screen.getByRole("button", { name: "Lead" }));
    expect(await screen.findByRole("button", { name: "Lead" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(requests.some((r) => r.url === "/api/contacts?status=lead")).toBe(true));
    expect(await screen.findByRole("link", { name: "Grace Hopper" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ada Lovelace" })).not.toBeInTheDocument();
  });

  it("adds a contact, choosing an organization from the list", async () => {
    const requests = mockApi({
      "GET /api/contacts": [],
      "GET /api/organizations": [organization({ id: 7, name: "Initech" })],
      "POST /api/contacts": contact({ id: 3, name: "Linus" }),
    });
    renderApp("/contacts");
    await userEvent.click(await screen.findByRole("button", { name: "Add contact" }));
    const dialog = screen.getByRole("dialog", { name: "Add contact" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Linus");
    await userEvent.selectOptions(await within(dialog).findByLabelText("Organization"), "7");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add contact" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/contacts",
          body: {
            name: "Linus",
            email: null,
            phone: null,
            job_title: null,
            organization_id: 7,
            status: "lead",
          },
        }),
      ),
    );
  });

  it("edits a contact", async () => {
    const requests = mockApi({
      "GET /api/contacts": [grace],
      "GET /api/organizations": [],
      "PATCH /api/contacts/2": contact({ id: 2, name: "Grace Hopper", status: "qualified" }),
    });
    renderApp("/contacts");
    await userEvent.click(within(await rowFor("Grace Hopper")).getByRole("button", { name: "Edit" }));
    const dialog = screen.getByRole("dialog", { name: "Edit contact" });
    await userEvent.selectOptions(within(dialog).getByLabelText("Status"), "qualified");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toContainEqual(expect.objectContaining({ method: "PATCH", url: "/api/contacts/2" })),
    );
  });

  it("deletes a contact after showing its impact", async () => {
    const requests = mockApi({
      "GET /api/contacts": [grace],
      "GET /api/contacts/2/impact": { unlinks: [], removes: [{ record: "activities", count: 2 }] },
      "DELETE /api/contacts/2": null,
    });
    renderApp("/contacts");
    await userEvent.click(within(await rowFor("Grace Hopper")).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete Grace Hopper?" });
    expect(await within(dialog).findByText("2 activities will be deleted.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    await waitFor(() => expect(requests).toContainEqual(expect.objectContaining({ method: "DELETE" })));
  });

  it("says when there are no contacts for the filter", async () => {
    mockApi({ "GET /api/contacts": [] });
    renderApp("/contacts");
    expect(await screen.findByText("No contacts here yet.")).toBeInTheDocument();
  });

  it("does not need an impact check until a delete is started", async () => {
    mockApi({ "GET /api/contacts": [grace], "GET /api/contacts/2/impact": NO_IMPACT });
    renderApp("/contacts");
    await screen.findByRole("link", { name: "Grace Hopper" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
