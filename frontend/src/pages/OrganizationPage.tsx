import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type OrganizationDetail } from "../api";
import { DealTable } from "../components/DealTable";
import { DataTable, type ColumnSpec } from "../components/DataTable";
import { Modal } from "../components/ConfirmDialog";
import { WhoLine } from "../components/WhoLine";
import { OrganizationForm, type Payload } from "../forms";

type ContactSummary = OrganizationDetail["contacts"][number];

const CONTACT_COLUMNS: ColumnSpec<ContactSummary>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (c) => c.name,
    render: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link>,
  },
  { id: "job_title", header: "Job title", sortValue: (c) => c.job_title ?? "" },
  {
    id: "status",
    header: "Status",
    sortValue: (c) => c.status,
    render: (c) => <span className="pill">{c.status}</span>,
  },
];

export function OrganizationPage() {
  const { id } = useParams();
  const organizationId = Number(id);
  const queryClient = useQueryClient();
  const organization = useQuery({
    queryKey: ["organization", organizationId],
    queryFn: () => api.get<OrganizationDetail>(`/api/organizations/${organizationId}`),
  });
  const [editing, setEditing] = useState(false);

  if (organization.isError) {
    return <p className="empty">This organization could not be found.</p>;
  }
  if (!organization.data) {
    return <p className="empty">Loading…</p>;
  }
  const org = organization.data;

  const save = async (payload: Payload) => {
    await api.patch(`/api/organizations/${org.id}`, payload);
    setEditing(false);
    await queryClient.invalidateQueries();
  };

  return (
    <section className="section">
      <Link to="/organizations">Back to organizations</Link>
      <div className="head">
        <div>
          <h1>{org.name}</h1>
          <p className="sub">{[org.industry, org.website].filter(Boolean).join(" · ") || "No details yet."}</p>
          <WhoLine record={org} />
        </div>
        <button type="button" className="button quiet" onClick={() => setEditing(true)}>
          Edit organization
        </button>
      </div>
      {org.notes ? (
        <div className="panel">
          <h2>Notes</h2>
          <p style={{ marginBottom: 0 }}>{org.notes}</p>
        </div>
      ) : null}
      <h2>Contacts</h2>
      <DataTable
        rows={org.contacts}
        columns={CONTACT_COLUMNS}
        rowKey={(c) => c.id}
        searchText={(c) => `${c.name} ${c.job_title ?? ""}`}
        searchLabel="Search contacts"
        emptyText="No contacts at this organization yet."
      />
      <h2>Deals</h2>
      <DealTable deals={org.deals} searchLabel="Search deals" emptyText="No deals with this organization yet." />
      {editing ? (
        <Modal title="Edit organization" onClose={() => setEditing(false)}>
          <OrganizationForm initial={org} save={save} onCancel={() => setEditing(false)} />
        </Modal>
      ) : null}
    </section>
  );
}
