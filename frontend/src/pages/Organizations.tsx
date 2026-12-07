import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Impact, type OrganizationRow } from "../api";
import { ConfirmDialog, Modal } from "../components/ConfirmDialog";
import { DataTable, type ColumnSpec } from "../components/DataTable";
import { OrganizationForm, type Payload } from "../forms";

export function Organizations() {
  const queryClient = useQueryClient();
  const rows = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.get<OrganizationRow[]>("/api/organizations"),
  });
  const [editing, setEditing] = useState<OrganizationRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);
  const impact = useQuery({
    queryKey: ["impact", "organizations", deleting?.id],
    queryFn: () => api.get<Impact>(`/api/organizations/${deleting!.id}/impact`),
    enabled: deleting !== null,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/api/organizations/${id}`),
    onSuccess: async () => {
      setDeleting(null);
      // Drop the impact check for the deleted record first, or it refetches a record that no longer exists.
      queryClient.removeQueries({ queryKey: ["impact"] });
      await queryClient.invalidateQueries();
    },
  });

  const save = async (payload: Payload) => {
    if (editing === "new" || editing === null) {
      await api.post("/api/organizations", payload);
    } else {
      await api.patch(`/api/organizations/${editing.id}`, payload);
    }
    setEditing(null);
    await queryClient.invalidateQueries();
  };

  const columns: ColumnSpec<OrganizationRow>[] = [
    {
      id: "name",
      header: "Name",
      sortValue: (r) => r.name,
      render: (r) => <Link to={`/organizations/${r.id}`}>{r.name}</Link>,
    },
    { id: "industry", header: "Industry", sortValue: (r) => r.industry ?? "" },
    { id: "website", header: "Website", sortValue: (r) => r.website ?? "" },
    { id: "contacts", header: "Contacts", sortValue: (r) => r.contacts_count, align: "right" },
    { id: "deals", header: "Deals", sortValue: (r) => r.deals_count, align: "right" },
  ];

  return (
    <section className="section">
      <div className="head">
        <div>
          <h1>Organizations</h1>
          <p className="sub">The companies you do business with.</p>
        </div>
      </div>
      <DataTable
        rows={rows.data ?? []}
        columns={columns}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.name} ${r.industry ?? ""} ${r.website ?? ""}`}
        searchLabel="Search organizations"
        emptyText="No organizations yet."
        toolbar={
          <button type="button" className="button" onClick={() => setEditing("new")}>
            Add organization
          </button>
        }
        actions={(r) => (
          <>
            <button type="button" className="link-button" onClick={() => setEditing(r)}>
              Edit
            </button>
            <button type="button" className="link-button" onClick={() => setDeleting(r)}>
              Delete
            </button>
          </>
        )}
      />
      {editing !== null ? (
        <Modal title={editing === "new" ? "Add organization" : "Edit organization"} onClose={() => setEditing(null)}>
          <OrganizationForm
            initial={editing === "new" ? undefined : editing}
            save={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      ) : null}
      {deleting && impact.data ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message="Deleting an organization cannot be undone."
          impact={impact.data}
          confirmLabel="Delete organization"
          busy={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate(deleting.id)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}
