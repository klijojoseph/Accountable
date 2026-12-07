import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Deal } from "../api";
import { date, money, percent } from "../format";
import { STAGE_BY_NAME } from "../stages";
import { DataTable, type ColumnSpec } from "./DataTable";
import { StagePill } from "./StagePill";

const COLUMNS: ColumnSpec<Deal>[] = [
  {
    id: "name",
    header: "Deal",
    sortValue: (d) => d.name,
    render: (d) => (
      <>
        <Link to={`/deals/${d.id}`}>{d.name}</Link>
        {d.is_late ? (
          <span className="pill rasp" style={{ marginLeft: 8 }}>
            Late
          </span>
        ) : null}
      </>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    sortValue: (d) => d.organization?.name ?? "",
    render: (d) => d.organization?.name ?? "None",
  },
  {
    id: "stage",
    header: "Stage",
    sortValue: (d) => STAGE_BY_NAME[d.stage].order,
    render: (d) => <StagePill stage={d.stage} />,
  },
  {
    id: "value",
    header: "Value",
    sortValue: (d) => d.value_cents,
    align: "right",
    render: (d) => <span className="num">{money(d.value_cents)}</span>,
  },
  {
    id: "probability",
    header: "Probability",
    sortValue: (d) => d.probability,
    align: "right",
    render: (d) => <span className="num">{percent(d.probability)}</span>,
  },
  {
    id: "expected",
    header: "Expected close",
    sortValue: (d) => d.expected_close_date ?? "",
    render: (d) => (d.expected_close_date ? date(d.expected_close_date) : "None"),
  },
  {
    id: "actual",
    header: "Actual close",
    sortValue: (d) => d.actual_close_date ?? "",
    render: (d) => (d.actual_close_date ? date(d.actual_close_date) : "None"),
  },
];

interface DealTableProps {
  deals: Deal[];
  emptyText: string;
  searchLabel: string;
  toolbar?: ReactNode;
  actions?: (deal: Deal) => ReactNode;
}

/** The deals table used on the Deals page and on organization and contact pages. */
export function DealTable({ deals, emptyText, searchLabel, toolbar, actions }: DealTableProps) {
  return (
    <DataTable
      rows={deals}
      columns={COLUMNS}
      rowKey={(d) => d.id}
      searchText={(d) => `${d.name} ${d.organization?.name ?? ""} ${d.stage}`}
      searchLabel={searchLabel}
      emptyText={emptyText}
      toolbar={toolbar}
      actions={actions}
    />
  );
}
