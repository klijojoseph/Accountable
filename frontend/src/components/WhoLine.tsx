/** Who added a record and who last changed it. Records from the sample data show "Sample data". */
export function WhoLine({ record }: { record: { created_by: string | null; updated_by: string | null } }) {
  return (
    <p className="meta who-line">
      Added by {record.created_by ?? "Sample data"} · Last changed by {record.updated_by ?? "Sample data"}
    </p>
  );
}
