import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Contact, type ContactStatus, type Impact } from "../api";
import { ConfirmDialog, Modal } from "../components/ConfirmDialog";
import { DataTable, type ColumnSpec } from "../components/DataTable";
import { ContactForm, type Payload } from "../forms";

const FILTERS: { value: "all" | ContactStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

export function Contacts() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"all" | ContactStatus>("all");
  const rows = useQuery({
    queryKey: ["contacts", status],
    queryFn: () => api.get<Contact[]>(status === "all" ? "/api/contacts" : `/api/contacts?status=${status}`),
  });
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const impact = useQuery({
    queryKey: ["impact", "contacts", deleting?.id],
    queryFn: () => api.get<Impact>(`/api/contacts/${deleting!.id}/impact`),
    enabled: deleting !== null,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/api/contacts/${id}`),
    onSuccess: async () => {
      setDeleting(null);
      queryClient.removeQueries({ queryKey: ["impact"] });
      await queryClient.invalidateQueries();
    },
  });

  const save = async (payload: Payload) => {
    if (editing === "new" || editing === null) {
      await api.post("/api/contacts", payload);
    } else {
      await api.patch(`/api/contacts/${editing.id}`, payload);
    }
    setEditing(null);
    await queryClient.invalidateQueries();
  };

  const columns: ColumnSpec<Contact>[] = [
    {
      id: "name",
      header: "Name",
      sortValue: (c) => c.name,
      render: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link>,
    },
    {
      id: "organization",
      header: "Organization",
      sortValue: (c) => c.organization_name ?? "",
      render: (c) => c.organization_name ?? "None",
    },
    { id: "job_title", header: "Job title", sortValue: (c) => c.job_title ?? "" },
    { id: "email", header: "Email", sortValue: (c) => c.email ?? "" },
    {
      id: "status",
      header: "Status",
      sortValue: (c) => c.status,
      render: (c) => <span className={`pill${c.status === "customer" ? " ink" : ""}`}>{c.status}</span>,
    },
  ];

  return (
    <section className="section">
      <div className="head">
        <div>
          <h1>Contacts</h1>
          <p className="sub">The people you deal with, leads and customers alike.</p>
        </div>
      </div>
      <DataTable
        rows={rows.data ?? []}
        columns={columns}
        rowKey={(c) => c.id}
        searchText={(c) => `${c.name} ${c.email ?? ""} ${c.job_title ?? ""} ${c.organization_name ?? ""}`}
        searchLabel="Search contacts"
        emptyText="No contacts here yet."
        toolbar={
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div className="segmented" role="group" aria-label="Filter by status">
              {FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={status === filter.value ? "on" : undefined}
                  aria-pressed={status === filter.value}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <button type="button" className="button" onClick={() => setEditing("new")}>
              Add contact
            </button>
          </div>
        }
        actions={(c) => (
          <>
            <button type="button" className="link-button" onClick={() => setEditing(c)}>
              Edit
            </button>
            <button type="button" className="link-button" onClick={() => setDeleting(c)}>
              Delete
            </button>
          </>
        )}
      />
      {editing !== null ? (
        <Modal title={editing === "new" ? "Add contact" : "Edit contact"} onClose={() => setEditing(null)}>
          <ContactForm
            initial={editing === "new" ? undefined : editing}
            save={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      ) : null}
      {deleting && impact.data ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message="Deleting a contact cannot be undone."
          impact={impact.data}
          confirmLabel="Delete contact"
          busy={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate(deleting.id)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}
