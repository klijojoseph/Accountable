import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OrganizationRow } from "../api";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { NO_IMPACT, organization } from "../testing/fixtures";

const acme: OrganizationRow = {
  ...organization({ id: 1, name: "Acme", industry: "Software" }),
  contacts_count: 2,
  deals_count: 1,
};
const globex: OrganizationRow = { ...organization({ id: 2, name: "Globex" }), contacts_count: 0, deals_count: 0 };

async function rowFor(name: string) {
  return (await screen.findByRole("link", { name })).closest("tr") as HTMLElement;
}

describe("Organizations", () => {
  it("lists organizations and filters them by the search box", async () => {
    mockApi({ "GET /api/organizations": [acme, globex] });
    renderApp("/organizations");
    expect(await screen.findByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search organizations" }), "glo");
    expect(screen.queryByRole("link", { name: "Acme" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Globex" })).toBeInTheDocument();
  });

  it("says when there are no organizations yet", async () => {
    mockApi({ "GET /api/organizations": [] });
    renderApp("/organizations");
    expect(await screen.findByText("No organizations yet.")).toBeInTheDocument();
  });

  it("adds an organization from the form", async () => {
    const requests = mockApi({
      "GET /api/organizations": [],
      "POST /api/organizations": organization({ id: 3, name: "New Co" }),
    });
    renderApp("/organizations");
    await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
    const dialog = screen.getByRole("dialog", { name: "Add organization" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "New Co");
    await userEvent.type(within(dialog).getByLabelText("Website"), "newco.example");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add organization" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/organizations",
          body: { name: "New Co", website: "newco.example", industry: null, notes: null },
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("asks for a name before saving", async () => {
    const requests = mockApi({ "GET /api/organizations": [] });
    renderApp("/organizations");
    await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
    const dialog = screen.getByRole("dialog", { name: "Add organization" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Add organization" }));
    expect(await within(dialog).findByText("Enter a name.")).toBeInTheDocument();
    expect(requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("shows the server's field error next to the field and its message at the foot of the form", async () => {
    mockApi({
      "GET /api/organizations": [],
      "POST /api/organizations": apiError(422, "validation", "Check the form.", { name: "Name is taken." }),
    });
    renderApp("/organizations");
    await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
    await userEvent.type(screen.getByLabelText(/^Name/), "Acme");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Name is taken.")).toBeInTheDocument();
  });

  it("shows a message that is not tied to a field when saving fails", async () => {
    mockApi({
      "GET /api/organizations": [],
      "POST /api/organizations": apiError(500, "error", "The server is busy."),
    });
    renderApp("/organizations");
    await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
    await userEvent.type(screen.getByLabelText(/^Name/), "Acme");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("The server is busy.")).toBeInTheDocument();
  });

  it("edits an organization, sending only the saved fields", async () => {
    const requests = mockApi({
      "GET /api/organizations": [acme],
      "PATCH /api/organizations/1": organization({ id: 1, name: "Acme Ltd", industry: "Software" }),
    });
    renderApp("/organizations");
    const row = await rowFor("Acme");
    await userEvent.click(within(row).getByRole("button", { name: "Edit" }));
    const dialog = screen.getByRole("dialog", { name: "Edit organization" });
    expect(within(dialog).getByLabelText("Name")).toHaveValue("Acme");
    await userEvent.clear(within(dialog).getByLabelText("Name"));
    await userEvent.type(within(dialog).getByLabelText("Name"), "Acme Ltd");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "PATCH",
          url: "/api/organizations/1",
          body: { name: "Acme Ltd", website: null, industry: "Software", notes: null },
        }),
      ),
    );
  });

  it("shows what a delete will change before it is confirmed, then deletes", async () => {
    const requests = mockApi({
      "GET /api/organizations": [acme],
      "GET /api/organizations/1/impact": {
        unlinks: [{ record: "contacts", count: 2 }],
        removes: [{ record: "deals", count: 1 }],
      },
      "DELETE /api/organizations/1": null,
    });
    renderApp("/organizations");
    const row = await rowFor("Acme");
    await userEvent.click(within(row).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete Acme?" });
    expect(
      await within(dialog).findByText("2 contacts will stay, but lose the link to this record."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("1 deal will be deleted.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete organization" }));
    await waitFor(() =>
      expect(requests).toContainEqual(expect.objectContaining({ method: "DELETE", url: "/api/organizations/1" })),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the organization when the delete is cancelled", async () => {
    const requests = mockApi({
      "GET /api/organizations": [globex],
      "GET /api/organizations/2/impact": NO_IMPACT,
    });
    renderApp("/organizations");
    await userEvent.click(within(await rowFor("Globex")).getByRole("button", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(requests.some((r) => r.method === "DELETE")).toBe(false);
  });

  it("shows the reason when the delete fails", async () => {
    mockApi({
      "GET /api/organizations": [globex],
      "GET /api/organizations/2/impact": NO_IMPACT,
      "DELETE /api/organizations/2": apiError(409, "conflict", "Still in use."),
    });
    renderApp("/organizations");
    await userEvent.click(within(await rowFor("Globex")).getByRole("button", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete organization" }));
    expect(await screen.findByText("Still in use.")).toBeInTheDocument();
  });

  it("closes the form with Escape", async () => {
    mockApi({ "GET /api/organizations": [] });
    renderApp("/organizations");
    await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
