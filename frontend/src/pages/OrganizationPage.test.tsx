import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { deal, organization } from "../testing/fixtures";

const detail = {
  ...organization({ id: 1, name: "Acme", industry: "Software", website: "acme.example", notes: "Key account" }),
  contacts: [{ id: 5, name: "Ada Lovelace", job_title: "CTO", status: "customer" }],
  deals: [deal({ id: 9, name: "Platform deal", organization: { id: 1, name: "Acme" } })],
};

describe("OrganizationPage", () => {
  it("shows the organization's details, notes, contacts and deals", async () => {
    mockApi({ "GET /api/organizations/1": detail });
    renderApp("/organizations/1");
    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByText("Software · acme.example")).toBeInTheDocument();
    expect(screen.getByText("Key account")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/5");
    expect(screen.getByRole("link", { name: "Platform deal" })).toHaveAttribute("href", "/deals/9");
  });

  it("says so when an organization has no details yet", async () => {
    mockApi({
      "GET /api/organizations/2": {
        ...detail,
        id: 2,
        industry: null,
        website: null,
        notes: null,
        contacts: [],
        deals: [],
      },
    });
    renderApp("/organizations/2");
    expect(await screen.findByText("No details yet.")).toBeInTheDocument();
    expect(screen.getByText("No contacts at this organization yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals with this organization yet.")).toBeInTheDocument();
  });

  it("shows a loading message until the organization arrives", async () => {
    mockApi({ "GET /api/organizations/1": detail });
    renderApp("/organizations/1");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
  });

  it("says when the organization cannot be found", async () => {
    mockApi({ "GET /api/organizations/99": apiError(404, "not_found", "Organization not found.") });
    renderApp("/organizations/99");
    expect(await screen.findByText("This organization could not be found.")).toBeInTheDocument();
  });

  it("edits the organization and saves the changes", async () => {
    const requests = mockApi({
      "GET /api/organizations/1": detail,
      "PATCH /api/organizations/1": { ...detail, notes: "Renewal in March" },
    });
    renderApp("/organizations/1");
    await userEvent.click(await screen.findByRole("button", { name: "Edit organization" }));
    const dialog = screen.getByRole("dialog", { name: "Edit organization" });
    await userEvent.clear(within(dialog).getByLabelText("Notes"));
    await userEvent.type(within(dialog).getByLabelText("Notes"), "Renewal in March");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "PATCH",
          url: "/api/organizations/1",
          body: { name: "Acme", website: "acme.example", industry: "Software", notes: "Renewal in March" },
        }),
      ),
    );
  });
});
