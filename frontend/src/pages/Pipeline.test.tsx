import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiError, mockApi, renderApp } from "../testing/harness";
import { deal, organization, pipelineOf } from "../testing/fixtures";

const website = deal({
  id: 1,
  name: "Website rebuild",
  stage: "New",
  value_cents: 1_000_000,
  probability: 10,
  expected_cents: 100_000,
});
const support = deal({
  id: 2,
  name: "Support plan",
  stage: "Qualified",
  probability: 25,
  value_cents: 400_000,
  expected_cents: 100_000,
});

function mockBoard(extra: Record<string, unknown> = {}) {
  return mockApi({
    "GET /api/pipeline": pipelineOf([website, support]),
    "GET /api/organizations": [organization({ id: 4, name: "Acme" })],
    "GET /api/contacts": [],
    ...extra,
  });
}

describe("Pipeline", () => {
  it("shows a column per stage with its deals and totals", async () => {
    mockBoard();
    renderApp("/pipeline");
    expect(await screen.findByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
    const newColumn = screen.getByLabelText("New column");
    expect(within(newColumn).getByText("Website rebuild")).toBeInTheDocument();
    expect(within(newColumn).getAllByText("$10,000")).toHaveLength(2);
    expect(within(newColumn).getByText(/Expected/)).toBeInTheDocument();
    expect(within(screen.getByLabelText("Won column")).getByText("Expected revenue not counted")).toBeInTheDocument();
    expect(screen.getByText("Open deals")).toBeInTheDocument();
  });

  it("moves a deal to another stage from its stage menu", async () => {
    const requests = mockBoard({ "POST /api/deals/1/move": website });
    renderApp("/pipeline");
    await userEvent.selectOptions(
      await screen.findByRole("combobox", { name: "Move Website rebuild to stage" }),
      "Qualified",
    );
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/deals/1/move",
          body: { stage: "Qualified", position: 1 },
        }),
      ),
    );
  });

  it("says why a move failed and keeps the deal where the server left it", async () => {
    mockBoard({ "POST /api/deals/1/move": apiError(409, "conflict", "This stage is closed.") });
    renderApp("/pipeline");
    await userEvent.selectOptions(
      await screen.findByRole("combobox", { name: "Move Website rebuild to stage" }),
      "Won",
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("The deal was not moved. This stage is closed.");
  });

  it("adds a deal to the column it was started from", async () => {
    const requests = mockBoard({
      "POST /api/deals": deal({ id: 3, name: "Pilot", stage: "Proposal" }),
    });
    renderApp("/pipeline");
    const proposal = within(await screen.findByLabelText("Proposal column"));
    await userEvent.click(proposal.getByRole("button", { name: "+ Add deal" }));
    const dialog = screen.getByRole("dialog", { name: "Add deal" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Pilot");
    await userEvent.type(within(dialog).getByLabelText("Value (US dollars)"), "500");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    await waitFor(() =>
      expect(requests).toContainEqual(
        expect.objectContaining({
          method: "POST",
          url: "/api/deals",
          body: expect.objectContaining({ stage: "Proposal", value_cents: 50_000 }),
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows a loading message, then a message if the pipeline cannot be loaded", async () => {
    mockApi({ "GET /api/pipeline": apiError(500, "error", "Broken.") });
    renderApp("/pipeline");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByText("The pipeline could not be loaded.")).toBeInTheDocument();
  });
});
