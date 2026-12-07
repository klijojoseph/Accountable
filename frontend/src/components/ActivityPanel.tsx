import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Activity, type ActivityKind } from "../api";
import { date, dateTime } from "../format";
import { ActivityForm, localDateTimeValue, type Payload } from "../forms";
import { ConfirmDialog, Modal } from "./ConfirmDialog";
import { WhoLine } from "./WhoLine";

const KIND_LABEL: Record<ActivityKind, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};

interface ActivityPanelProps {
  owner: { type: "contacts" | "deals"; id: number };
}

/** A record's timeline, newest first, with the form to log, edit and delete activities. */
export function ActivityPanel({ owner }: ActivityPanelProps) {
  const queryClient = useQueryClient();
  const timeline = useQuery({
    queryKey: ["timeline", owner.type, owner.id],
    queryFn: () => api.get<Activity[]>(`/api/${owner.type}/${owner.id}/timeline`),
  });
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const today = localDateTimeValue().slice(0, 10);

  const refresh = () => queryClient.invalidateQueries();

  const save = async (payload: Payload) => {
    if (editing === "new") {
      const link = owner.type === "contacts" ? { contact_id: owner.id } : { deal_id: owner.id };
      await api.post("/api/activities", { ...payload, ...link });
    } else if (editing) {
      await api.patch(`/api/activities/${editing.id}`, payload);
    }
    setEditing(null);
    await refresh();
  };

  const toggleDone = useMutation({
    mutationFn: (activity: Activity) => api.patch(`/api/activities/${activity.id}`, { is_done: !activity.is_done }),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (activity: Activity) => api.delete(`/api/activities/${activity.id}`),
    onSuccess: async () => {
      setDeleting(null);
      await refresh();
    },
  });

  const items = timeline.data ?? [];

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Timeline</h2>
          <p className="hint">Newest first. Stage changes are added automatically.</p>
        </div>
        <button type="button" className="button" onClick={() => setEditing("new")}>
          Log activity
        </button>
      </div>
      {items.length === 0 ? (
        <p className="empty">Nothing logged yet. Log a note, call or email to start the timeline.</p>
      ) : (
        <div className="timeline">
          {items.map((activity) => {
            const isStage = activity.kind === "stage_change";
            const overdue = activity.follow_up_date !== null && !activity.is_done && activity.follow_up_date < today;
            return (
              <div key={activity.id} className={`timeline-item${isStage ? " stage" : ""}`}>
                <span className="dot" />
                <div>
                  <div className="kind">{KIND_LABEL[activity.kind]}</div>
                  <div className="body">{activity.description || "No description"}</div>
                  <WhoLine record={activity} />
                  {activity.follow_up_date ? (
                    <div className="meta" style={{ marginTop: 4 }}>
                      Follow up {date(activity.follow_up_date)}{" "}
                      {activity.is_done ? "· done" : overdue ? <span className="pill rasp">Overdue</span> : null}
                    </div>
                  ) : null}
                  {!isStage ? (
                    <div className="meta" style={{ marginTop: 6 }}>
                      {activity.follow_up_date ? (
                        <button type="button" className="link-button" onClick={() => toggleDone.mutate(activity)}>
                          {activity.is_done ? "Reopen" : "Mark done"}
                        </button>
                      ) : null}{" "}
                      <button type="button" className="link-button" onClick={() => setEditing(activity)}>
                        Edit
                      </button>{" "}
                      <button type="button" className="link-button" onClick={() => setDeleting(activity)}>
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className="when">{dateTime(activity.occurred_at)}</div>
              </div>
            );
          })}
        </div>
      )}
      {editing !== null ? (
        <Modal title={editing === "new" ? "Log activity" : "Edit activity"} onClose={() => setEditing(null)}>
          <ActivityForm
            initial={editing === "new" ? undefined : editing}
            save={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title="Delete this activity?"
          message="The activity is removed from the timeline. This cannot be undone."
          confirmLabel="Delete activity"
          busy={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate(deleting)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}
