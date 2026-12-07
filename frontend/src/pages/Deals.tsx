import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Deal, type Impact } from "../api";
import { ConfirmDialog, Modal } from "../components/ConfirmDialog";
import { DealTable } from "../components/DealTable";
import { DealForm, type Payload } from "../forms";

export function Deals() {
  const queryClient = useQueryClient();
  const rows = useQuery({ queryKey: ["deals"], queryFn: () => api.get<Deal[]>("/api/deals") });
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const impact = useQuery({
    queryKey: ["impact", "deals", deleting?.id],
    queryFn: () => api.get<Impact>(`/api/deals/${deleting!.id}/impact`),
    enabled: deleting !== null,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/api/deals/${id}`),
    onSuccess: async () => {
      setDeleting(null);
      queryClient.removeQueries({ queryKey: ["impact"] });
      await queryClient.invalidateQueries();
    },
  });

  const save = async (payload: Payload) => {
    if (editing === "new" || editing === null) {
      await api.post("/api/deals", payload);
    } else {
      await api.patch(`/api/deals/${editing.id}`, payload);
    }
    setEditing(null);
    await queryClient.invalidateQueries();
  };

  return (
    <section className="section">
      <div className="head">
        <div>
          <h1>Deals</h1>
          <p className="sub">The potential sales, and where each one stands.</p>
        </div>
      </div>
      <DealTable
        deals={rows.data ?? []}
        searchLabel="Search deals"
        emptyText="No deals yet."
        toolbar={
          <button type="button" className="button" onClick={() => setEditing("new")}>
            Add deal
          </button>
        }
        actions={(d) => (
          <>
            <button type="button" className="link-button" onClick={() => setEditing(d)}>
              Edit
            </button>
            <button type="button" className="link-button" onClick={() => setDeleting(d)}>
              Delete
            </button>
          </>
        )}
      />
      {editing !== null ? (
        <Modal title={editing === "new" ? "Add deal" : "Edit deal"} onClose={() => setEditing(null)}>
          <DealForm initial={editing === "new" ? undefined : editing} save={save} onCancel={() => setEditing(null)} />
        </Modal>
      ) : null}
      {deleting && impact.data ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message="Deleting a deal cannot be undone."
          impact={impact.data}
          confirmLabel="Delete deal"
          busy={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate(deleting.id)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}
