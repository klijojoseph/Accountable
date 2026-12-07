import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderApp } from "../testing/harness";
import { deal, NO_IMPACT, organization } from "../testing/fixtures";

const late = deal({ id: 1, name: "Website rebuild", is_late: true, organization: { id: 4, name: "Acme" } });
const quiet = deal({ id: 2, name: "Support plan", stage: "Qualified", probability: 25 });

async function rowFor(name: string) {
  return (await screen.findByRole("link", { name })).closest("tr") as HTMLElement;
}

describe("Deals", () => {
  it("lists deals with their stage, value, and a Late flag, and filters them by search", async () => {
    mockApi({ "GET /api/deals": [late, quiet] });
    renderApp("/deals");
    expect(await screen.findByRole("link", { name: "Website rebuild" })).toHaveAttribute("href", "/deals/1");
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getAllByText("$10,000")).toHaveLength(2);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), "support");
    expect(screen.queryByRole("link", { name: "Website rebuild" })).not.toBeInTheDocument();
  });

  it("says when there are no deals yet", async () => {
    mockApi({ "GET /api/deals": [] });
    renderApp("/deals");
    expect(await screen.findByText("No deals yet.")).toBeInTheDocument();
  });

  it("adds a deal, turning the dollar value into cents and leaving out a blank probability", async () => {
    const requests = mockApi({
      "GET /api/deals": [],
      "GET /api/organizations": [organization({ id: 4, name: "Acme" })],
      "GET /api/contacts": [],
      "POST /api/deals": deal({ id: 3, name: "Renewal" }),
    });
    renderApp("/deals");
    await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
    const dialog = screen.getByRole("dialog", { name: "Add deal" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Renewal");
    await userEvent.selectOptions(await within(dialog).findByLabelText("Organization"), "4");
    await userEvent.type(within(dialog).getByLabelText("Value (US dollars)"), "2500");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/deals",
          body: {
            name: "Renewal",
            organization_id: 4,
            main_contact_id: null,
            stage: "New",
            value_cents: 250_000,
            expected_close_date: null,
          },
        }),
      ),
    );
  });

  it("sends a typed probability when adding a deal", async () => {
    const requests = mockApi({
      "GET /api/deals": [],
      "GET /api/organizations": [],
      "GET /api/contacts": [],
      "POST /api/deals": deal({ id: 3 }),
    });
    renderApp("/deals");
    await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
    const dialog = screen.getByRole("dialog", { name: "Add deal" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Pilot");
    await userEvent.type(within(dialog).getByLabelText("Value (US dollars)"), "100");
    await userEvent.type(within(dialog).getByLabelText(/Probability of close/), "60");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({ method: "POST", body: expect.objectContaining({ probability: 60 }) }),
      ),
    );
  });

  it("explains a bad value and a bad probability next to their fields, and sends nothing", async () => {
    const requests = mockApi({
      "GET /api/deals": [],
      "GET /api/organizations": [],
      "GET /api/contacts": [],
    });
    renderApp("/deals");
    await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
    const dialog = screen.getByRole("dialog", { name: "Add deal" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Bad");
    await userEvent.type(within(dialog).getByLabelText("Value (US dollars)"), "abc");
    await userEvent.type(within(dialog).getByLabelText(/Probability of close/), "150");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    expect(await within(dialog).findByText("Enter an amount of zero or more.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter a whole percent from 0 to 100, or leave it blank.")).toBeInTheDocument();
    expect(requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("edits a deal without resending a probability that did not change", async () => {
    const requests = mockApi({
      "GET /api/deals": [quiet],
      "GET /api/organizations": [],
      "GET /api/contacts": [],
      "PATCH /api/deals/2": quiet,
    });
    renderApp("/deals");
    await userEvent.click(within(await rowFor("Support plan")).getByRole("button", { name: "Edit" }));
    const dialog = screen.getByRole("dialog", { name: "Edit deal" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(requests.some((r) => r.method === "PATCH")).toBe(true));
    const patch = requests.find((r) => r.method === "PATCH")!;
    expect(patch.body).not.toHaveProperty("probability");
  });

  it("deletes a deal after showing its impact", async () => {
    const requests = mockApi({
      "GET /api/deals": [quiet],
      "GET /api/deals/2/impact": { unlinks: [], removes: [{ record: "activities", count: 1 }] },
      "DELETE /api/deals/2": null,
    });
    renderApp("/deals");
    await userEvent.click(within(await rowFor("Support plan")).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete Support plan?" });
    expect(await within(dialog).findByText("1 activity will be deleted.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    await waitFor(() =>
      expect(requests).toContainEqual(expect.objectContaining({ method: "DELETE", url: "/api/deals/2" })),
    );
  });

  it("does not check the impact of a deal until its delete is started", async () => {
    const requests = mockApi({ "GET /api/deals": [quiet], "GET /api/deals/2/impact": NO_IMPACT });
    renderApp("/deals");
    await screen.findByRole("link", { name: "Support plan" });
    expect(requests.some((r) => r.url.includes("impact"))).toBe(false);
  });
});
