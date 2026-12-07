import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ContactDetail } from "../api";
import { ActivityPanel } from "../components/ActivityPanel";
import { DealTable } from "../components/DealTable";
import { Modal } from "../components/ConfirmDialog";
import { WhoLine } from "../components/WhoLine";
import { ContactForm, type Payload } from "../forms";

export function ContactPage() {
  const { id } = useParams();
  const contactId = Number(id);
  const queryClient = useQueryClient();
  const contact = useQuery({
    queryKey: ["contact", contactId],
    queryFn: () => api.get<ContactDetail>(`/api/contacts/${contactId}`),
  });
  const [editing, setEditing] = useState(false);

  if (contact.isError) {
    return <p className="empty">This contact could not be found.</p>;
  }
  if (!contact.data) {
    return <p className="empty">Loading…</p>;
  }
  const person = contact.data;

  const save = async (payload: Payload) => {
    await api.patch(`/api/contacts/${person.id}`, payload);
    setEditing(false);
    await queryClient.invalidateQueries();
  };

  return (
    <section className="section">
      <Link to="/contacts">Back to contacts</Link>
      <div className="head">
        <div>
          <h1>{person.name}</h1>
          <p className="sub">{person.job_title ?? "No job title yet."}</p>
          <WhoLine record={person} />
        </div>
        <button type="button" className="button quiet" onClick={() => setEditing(true)}>
          Edit contact
        </button>
      </div>
      <div className="panel">
        <div className="form" style={{ gap: "10px 24px" }}>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Status
            </div>
            <span className={`pill${person.status === "customer" ? " ink" : ""}`}>{person.status}</span>
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Organization
            </div>
            {person.organization_id !== null ? (
              <Link to={`/organizations/${person.organization_id}`}>{person.organization_name}</Link>
            ) : (
              "No organization"
            )}
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Email
            </div>
            {person.email ? <a href={`mailto:${person.email}`}>{person.email}</a> : "None"}
          </div>
          <div>
            <div className="hint" style={{ margin: 0 }}>
              Phone
            </div>
            {person.phone ?? "None"}
          </div>
        </div>
      </div>
      <h2>Deals</h2>
      <DealTable deals={person.deals} searchLabel="Search deals" emptyText="No deals with this contact yet." />
      <ActivityPanel owner={{ type: "contacts", id: person.id }} />
      {editing ? (
        <Modal title="Edit contact" onClose={() => setEditing(false)}>
          <ContactForm initial={person} save={save} onCancel={() => setEditing(false)} />
        </Modal>
      ) : null}
    </section>
  );
}
