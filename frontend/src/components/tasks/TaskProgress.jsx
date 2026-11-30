export default function TaskProgress({ progress, summary, status }) {
  if (progress == null) return <div className={`task-progress task-progress-pending${status === "Local only" ? " task-progress-failed" : ""}`}><div><strong>{status === "Local only" ? "Not confirmed" : "Execution status"}</strong><span>{status === "Local only" ? "API response missing" : "not reported by API"}</span></div><small>{summary}</small></div>;
  return <div className="task-progress">
    <div><strong>{progress}%</strong><span>completion</span></div>
    <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
    <small>{summary}</small>
  </div>;
}
