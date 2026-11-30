import { useEffect, useRef, useState } from "react";
import Status from "./Status";

const iconPaths = {
  overview: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
  tasks: <><path d="M8 6h13M8 12h13M8 18h13"/><path d="m3 6 1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2"/></>,
  approvals: <><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></>,
  audit: <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></>,
  orders: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/></>,
  inventory: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 16l9 5 9-5M12 13v8"/></>,
  procurement: <><path d="M7 7h14l-3-3m3 3-3 3M17 17H3l3 3m-3-3 3-3"/></>,
  agents: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.5a3 3 0 0 1 0 5.8M17 14c2.3.5 4 2.5 4 5"/></>,
  reports: <><path d="M4 20V10m5 10V4m5 16v-7m5 7V7"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.9 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z"/></>,
  notification: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  collapse: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 10l-2 2 2 2"/></>,
  expand: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m4-8 2-2-2-2"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
};
export function Icon({ name, size = 16, className = "" }) { return <svg className={`icon ${className}`} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name] || iconPaths.overview}</svg>; }
export function PageIntro({ eyebrow, title, description, action }) { return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>; }
export function Button({ children, variant = "primary", onClick, ...props }) { return <button className={`button ${variant}`} onClick={onClick} {...props}>{children}</button>; }
export function Modal({ title, children, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const focusable = () => [...dialogRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    focusable()[0]?.focus();
    const handleKey = (event) => {
      if (event.key === "Escape") { closeRef.current(); return; }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) { event.preventDefault(); return; }
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("keydown", handleKey); if (previouslyFocused?.isConnected) previouslyFocused.focus(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRef.current(); }}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onMouseDown={e => e.stopPropagation()}><header><h3 id="modal-title">{title}</h3><button className="close" aria-label="Close dialog" onClick={() => closeRef.current()}>×</button></header>{children}</section></div>;
}
export function TaskComposer({ onSubmit, compact = false }) { const [open, setOpen] = useState(false); const [text, setText] = useState(""); const [priority, setPriority] = useState("normal"); const [submitting, setSubmitting] = useState(false); const submit = async (event) => { event.preventDefault(); if (text.trim().length < 10 || submitting) return; setSubmitting(true); try { await onSubmit(text.trim(), priority); setText(""); setPriority("normal"); setOpen(false); } finally { setSubmitting(false); } }; return <><Button onClick={() => setOpen(true)}>{compact ? "Create task" : "Create task"}</Button>{open && <Modal title="Create task" onClose={() => !submitting && setOpen(false)}><form onSubmit={submit}><p className="modal-copy">State the outcome you need. The operations team will process the request and show its status here.</p><label className="field-label" htmlFor="task-objective">Objective</label><textarea id="task-objective" className="objective-input" minLength={10} maxLength={2000} required autoFocus value={text} onChange={event => setText(event.target.value)} placeholder="Investigate delayed order ORD-1042 and report available actions." /><div className="form-hint">{text.trim().length}/2000 characters · minimum 10</div><label className="field-label" htmlFor="task-priority">Priority</label><select id="task-priority" className="form-input" value={priority} onChange={(event) => setPriority(event.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select><footer><Button type="button" variant="secondary" disabled={submitting} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={text.trim().length < 10 || submitting}>{submitting ? "Submitting…" : <>Submit task <span>→</span></>}</Button></footer></form></Modal>}</>; }
export function TaskTable({ tasks, onOpen, compact = false }) { return <div className={`table-wrap task-table-wrap${compact ? " compact" : ""}`}><table><thead><tr><th>Task ID</th><th>Objective</th><th>Priority</th><th>Status</th><th>Created</th><th>Updated</th>{!compact && <th>Assigned agents</th>}<th><span className="sr-only">Open task</span></th></tr></thead><tbody>{tasks.map(t => <tr key={t.id} tabIndex={onOpen ? 0 : undefined} aria-label={onOpen ? `Open task ${t.title}` : undefined} onClick={() => onOpen?.(t.id)} onKeyDown={(e) => { if (onOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(t.id); } }}><td className="mono">{t.task_key || t.id}<span className="source-inline">{t.source === "api" ? "API" : t.source === "sample" ? "Example" : "Browser"}</span></td><td><div className="task-cell"><span className="task-mark" aria-hidden="true"/><div><b>{t.title}</b></div></div></td><td><span className="priority-label">{t.priority || "—"}</span></td><td><Status>{t.status}</Status></td><td className="muted-cell">{t.created_at ? new Date(t.created_at).toLocaleString() : t.time || "—"}</td><td className="muted-cell">{t.updated_at || t.last_updated_at ? new Date(t.updated_at || t.last_updated_at).toLocaleString() : "—"}</td>{!compact && <td>{(t.agents || []).length ? <div className="table-agents">{(t.agents || []).slice(0, 3).map((x, i) => <span key={i} title={x}>{x[0]}</span>)}<small>{t.agents.join(", ")}</small></div> : <span className="muted-cell">Not provided</span>}</td>}<td><span className="row-arrow" aria-hidden="true">↗</span></td></tr>)}</tbody></table></div>; }
