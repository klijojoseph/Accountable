import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, type ColumnSpec } from "./DataTable";

interface Item {
  id: number;
  name: string;
  count: number;
}

const items: Item[] = [
  { id: 1, name: "Beta", count: 2 },
  { id: 2, name: "Alpha", count: 1 },
  { id: 3, name: "Gamma", count: 3 },
];

const columns: ColumnSpec<Item>[] = [
  { id: "name", header: "Name", sortValue: (row) => row.name },
  { id: "count", header: "Count", sortValue: (row) => row.count, align: "right" },
];

function renderTable() {
  render(
    <DataTable
      rows={items}
      columns={columns}
      rowKey={(row) => row.id}
      searchText={(row) => row.name}
      searchLabel="Search items"
      emptyText="No items yet."
    />,
  );
}

function namesInOrder(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent ?? "");
}

describe("DataTable", () => {
  it("filters rows by the search box, ignoring case", async () => {
    renderTable();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search items" }), "AL");
    expect(namesInOrder()).toEqual(["Alpha"]);
  });

  it("shows the empty message when there are no rows", () => {
    render(
      <DataTable
        rows={[]}
        columns={columns}
        rowKey={(row) => row.id}
        searchText={(row) => row.name}
        searchLabel="Search items"
        emptyText="No items yet."
      />,
    );
    expect(screen.getByText("No items yet.")).toBeInTheDocument();
  });

  it("sorts ascending on the first click of a heading and descending on the second", async () => {
    renderTable();
    const heading = screen.getByRole("button", { name: "Name" });
    await userEvent.click(heading);
    expect(namesInOrder()).toEqual(["Alpha", "Beta", "Gamma"]);
    await userEvent.click(heading);
    expect(namesInOrder()).toEqual(["Gamma", "Beta", "Alpha"]);
  });

  it("sorts numbers by value, largest first on the first click", async () => {
    renderTable();
    const heading = screen.getByRole("button", { name: "Count" });
    await userEvent.click(heading);
    expect(namesInOrder()).toEqual(["Gamma", "Beta", "Alpha"]);
    await userEvent.click(heading);
    expect(namesInOrder()).toEqual(["Alpha", "Beta", "Gamma"]);
  });
});
