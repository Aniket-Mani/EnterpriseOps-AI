import { useMemo, useState } from "react";
import { PageIntro } from "../components/common/UI";
import Status from "../components/common/Status";
import { downloadCsv } from "../utils/download";

const dateValue = (value) => value ? new Date(value).getTime() : 0;

export default function AuditLog({ data }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All events");
  const rows = useMemo(() => [
    ...data.tasks.map((task) => ({
      id: `task-${task.id}`, time: task.created_at || null, fallback: task.time || "Time unavailable",
      type: "Task", actor: task.source === "api" ? "Operations API" : task.source === "sample" ? "Illustrative fixture" : "Workspace record",
      action: "Task record available", subject: task.title, status: task.status,
      reference: task.task_key || task.id, source: task.source === "api" ? "API response" : task.source === "sample" ? "Sample data" : "This browser",
    })),
    ...data.approvals.map((approval) => ({
      id: `approval-${approval.id}`, time: approval.requested_at || null, fallback: approval.time || "Time unavailable",
      type: "Approval", actor: approval.requestedBy || "Unknown requester",
      action: "Approval request",
      subject: approval.title, status: approval.status, reference: approval.id,
      source: approval.source === "api" ? "API response" : approval.source === "demo" ? "Sample data" : "This browser",
    })),
  ].sort((a, b) => dateValue(b.time) - dateValue(a.time)), [data.tasks, data.approvals]);
  const filtered = rows.filter((row) => (kind === "All events" || row.type === kind) && `${row.action} ${row.subject} ${row.actor} ${row.reference}`.toLowerCase().includes(query.toLowerCase()));
  const exportRows = () => downloadCsv([["Timestamp", "Event", "Type", "Actor", "Subject", "Status", "Reference", "Source"], ...filtered.map((r) => [r.time ? new Date(r.time).toISOString() : r.fallback, r.action, r.type, r.actor, r.subject, r.status, r.reference, r.source])], "enterpriseops-audit-records.csv");

  return <>
    <PageIntro eyebrow="GOVERNANCE / RECORDS" title="Audit log" description="Chronological task and approval records available to this browser workspace." action={<button className="button secondary" onClick={exportRows}>↓ Export records</button>} />
    <div className="audit-scope"><b>{rows.length} activity records</b></div>
    <div className="toolbar audit-toolbar"><div className="tabs" aria-label="Filter audit records">{["All events", "Task", "Approval"].map((value) => <button type="button" aria-pressed={kind === value} key={value} className={kind === value ? "selected" : ""} onClick={() => setKind(value)}>{value}</button>)}</div><label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Search audit records" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search actor, event, reference" /></label></div>
    <section className="panel table-panel audit-panel"><div className="table-wrap"><table><thead><tr><th>Event</th><th>Actor</th><th>Subject</th><th>Status</th><th>Timestamp</th><th>Source</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id}><td><div className="audit-event"><span className={`audit-mark ${row.type.toLowerCase()}`}>{row.type === "Task" ? "✦" : "✓"}</span><div><b>{row.action}</b><small className="mono">{row.reference}</small></div></div></td><td>{row.actor}</td><td className="audit-subject">{row.subject}</td><td><Status>{row.status}</Status></td><td>{row.time ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.time)) : row.fallback}</td><td><span className="source-label">{row.source}</span></td></tr>)}</tbody></table></div>{filtered.length === 0 && <div className="empty-state">No records match this search.</div>}<div className="table-footer">Showing <b>{filtered.length}</b> of {rows.length} available records</div></section>
  </>;
}
