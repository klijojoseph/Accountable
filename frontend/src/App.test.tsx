import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, mockApi } from "./testing/harness";
import { EMPTY_DASHBOARD, pipelineOf } from "./testing/fixtures";

describe("App", () => {
  it("shows the navigation and the dashboard at the root", async () => {
    mockApi({ "GET /api/dashboard": EMPTY_DASHBOARD, "GET /api/pipeline": pipelineOf([]) });
    renderApp("/");
    expect(screen.getByRole("link", { name: "Organizations" })).toHaveAttribute("href", "/organizations");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("moves between sections from the navigation", async () => {
    mockApi({
      "GET /api/dashboard": EMPTY_DASHBOARD,
      "GET /api/pipeline": pipelineOf([]),
      "GET /api/deals": [],
    });
    renderApp("/");
    await userEvent.click(screen.getByRole("link", { name: "Deals" }));
    expect(await screen.findByRole("heading", { name: "Deals" })).toBeInTheDocument();
  });

  it.each([
    ["/organizations", "Organizations", "GET /api/organizations"],
    ["/contacts", "Contacts", "GET /api/contacts"],
    ["/deals", "Deals", "GET /api/deals"],
    ["/pipeline", "Pipeline", "GET /api/pipeline"],
  ])("opens the %s section", async (path, heading, endpoint) => {
    mockApi({ [endpoint]: endpoint.includes("pipeline") ? pipelineOf([]) : [] });
    renderApp(path);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });
});
