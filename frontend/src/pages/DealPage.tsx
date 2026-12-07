import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Deal } from "../api";
import { ActivityPanel } from "../components/ActivityPanel";
import { Modal } from "../components/ConfirmDialog";
import { WhoLine } from "../components/WhoLine";
import { StagePill } from "../components/StagePill";
import { DealForm, type Payload } from "../forms";
import { date, money, percent } from "../format";

export function DealPage() {
  const { id } = useParams();
  const dealId = Number(id);
  const queryClient = useQueryClient();
  const deal = useQuery({ queryKey: ["deal", dealId], queryFn: () => api.get<Deal>(`/api/deals/${dealId}`) });
  const [editing, setEditing] = useState(false);

  if (deal.isError) {
    return <p className="empty">This deal could not be found.</p>;
  }
  if (!deal.data) {
    return <p className="empty">Loading…</p>;
  }
  const item = deal.data;

  const save = async (payload: Payload) => {
    await api.patch(`/api/deals/${item.id}`, payload);
    setEditing(false);
    await queryClient.invalidateQueries();
  };

  return (
    <section className="section">
      <Link to="/deals">Back to deals</Link>
      <div className="head">
        <div>
          <h1>
            {item.name}{" "}
            {item.is_late ? (
              <span className="pill rasp" style={{ verticalAlign: "middle", marginLeft: 8 }}>
                Late
              </span>
            ) : null}
          </h1>
          <p className="sub">
            <StagePill stage={item.stage} />{" "}
            <span className="num" style={{ marginLeft: 8 }}>
              {money(item.value_cents)}
            </span>
          </p>
          <WhoLine record={item} />
        </div>
        <button type="button" className="button quiet" onClick={() => setEditing(true)}>
          Edit deal
        </button>
      </div>
      <div className="panel">
        <div className="form" style={{ gap: "12px 24px" }}>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Probability of close
            </div>
            <span className="num">{percent(item.probability)}</span>
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Expected revenue
            </div>
            <span className="num">{money(item.expected_cents)}</span>
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Expected close
            </div>
            {item.expected_close_date ? date(item.expected_close_date) : "None"}
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Actual close
            </div>
            {item.actual_close_date ? date(item.actual_close_date) : "Not closed yet"}
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Organization
            </div>
            {item.organization ? (
              <Link to={`/organizations/${item.organization.id}`}>{item.organization.name}</Link>
            ) : (
              "None"
            )}
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Main contact
            </div>
            {item.main_contact ? (
              <Link to={`/contacts/${item.main_contact.id}`}>{item.main_contact.name}</Link>
            ) : (
              "None"
            )}
          </div>
        </div>
      </div>
      <ActivityPanel owner={{ type: "deals", id: item.id }} />
      {editing ? (
        <Modal title="Edit deal" onClose={() => setEditing(false)}>
          <DealForm initial={item} save={save} onCancel={() => setEditing(false)} />
        </Modal>
      ) : null}
    </section>
  );
}
