import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { mockApi } from "../testing/harness";
import { TopSearch } from "./TopSearch";

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderSearch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/"]}>
        <TopSearch />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const box = () => screen.getByRole("searchbox", { name: "Search" });

const RESULTS = {
  organizations: [{ id: 3, name: "Acme Corp", detail: "Logistics" }],
  contacts: [{ id: 7, name: "Dana Acme", detail: "Acme Corp" }],
  deals: [{ id: 5, name: "Acme pilot", detail: "Proposal" }],
};

describe("TopSearch", () => {
  it("shows no results and makes no request while the box is empty", () => {
    const requests = mockApi({});
    renderSearch();
    expect(box()).toHaveValue("");
    expect(screen.queryByRole("heading", { name: "Organizations" })).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("groups the results under Organizations, Contacts and Deals, with their detail", async () => {
    mockApi({ "GET /api/search?q=acme": RESULTS });
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });

    const organizations = await screen.findByRole("region", { name: "Organizations" });
    expect(within(organizations).getByRole("link", { name: /Acme Corp/ })).toHaveTextContent("Logistics");
    expect(screen.getByRole("region", { name: "Contacts" })).toHaveTextContent("Dana Acme");
    expect(screen.getByRole("region", { name: "Deals" })).toHaveTextContent("Proposal");
  });

  it("opens the first result when Enter is pressed", async () => {
    mockApi({ "GET /api/search?q=acme": RESULTS });
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });
    await screen.findByRole("region", { name: "Organizations" });

    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("location")).toHaveTextContent("/organizations/3");
    expect(box()).toHaveValue("");
  });

  it("moves through the results with the arrow keys, then opens the one chosen", async () => {
    mockApi({ "GET /api/search?q=acme": RESULTS });
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });
    await screen.findByRole("region", { name: "Organizations" });

    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: /Acme pilot/ })).toHaveAttribute("aria-current", "true");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("location")).toHaveTextContent("/deals/5");
  });

  it("wraps the arrow keys around the list", async () => {
    mockApi({ "GET /api/search?q=acme": RESULTS });
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });
    await screen.findByRole("region", { name: "Organizations" });

    fireEvent.keyDown(box(), { key: "ArrowUp" });
    expect(screen.getByRole("link", { name: /Acme pilot/ })).toHaveAttribute("aria-current", "true");
  });

  it("opens a result when it is clicked", async () => {
    mockApi({ "GET /api/search?q=acme": RESULTS });
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });
    fireEvent.click(await screen.findByRole("link", { name: /Dana Acme/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/contacts/7");
  });

  it("says no matches, with what was typed", async () => {
    mockApi({ "GET /api/search?q=zzz": { organizations: [], contacts: [], deals: [] } });
    renderSearch();
    fireEvent.change(box(), { target: { value: "zzz" } });
    expect(await screen.findByText("No matches for “zzz”")).toBeInTheDocument();
  });

  it("does nothing on Enter when there are no results", async () => {
    mockApi({ "GET /api/search?q=zzz": { organizations: [], contacts: [], deals: [] } });
    renderSearch();
    fireEvent.change(box(), { target: { value: "zzz" } });
    await screen.findByText(/No matches for/);
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("location")).toHaveTextContent("/");
  });

  it("clears the box on Escape", () => {
    mockApi({});
    renderSearch();
    fireEvent.change(box(), { target: { value: "acme" } });
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(box()).toHaveValue("");
  });
});
