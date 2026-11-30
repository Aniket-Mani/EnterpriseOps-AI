import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { agents as agentDirectory } from "../utils/demoData";
import { Button } from "../components/common/UI";
import Status from "../components/common/Status";
import TaskProgress from "../components/tasks/TaskProgress";
import { tasksApi } from "../services/api";
import { downloadJson } from "../utils/download";

function statusToProgress(status) {
  if (status === "Completed") return 100;
  if (["Failed", "Cancelled"].includes(status)) return 0;
  return null;
}

export default function TaskDetails({ data }) {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const task = useMemo(() => data.tasks.find((item) => item.id === taskId || item.local_alias === taskId), [data.tasks, taskId]);
  const [refreshing, setRefreshing] = useState(false);
  const isLiveTask = task?.source === "api";

  useEffect(() => {
    if (task?.id && task.id !== taskId) navigate(`/tasks/${task.id}`, { replace: true });
  }, [navigate, task?.id, taskId]);

  useEffect(() => {
    if (!isLiveTask) return undefined;
    let mounted = true;
    const refresh = async () => {
      try {
        const current = await tasksApi.get(taskId);
        if (!mounted) return;
        const status = current.status?.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || task.status;
        data.setTasks((items) => items.map((item) => item.id === taskId ? {
          ...item,
          title: current.objective || item.title,
          task_key: current.task_key || item.task_key,
          status,
          progress: statusToProgress(status),
          summary: current.final_report?.summary || current.final_report?.root_cause || item.summary,
          final_report: current.final_report,
          updated_at: current.updated_at,
        } : item));
      } catch { /* Keep the last known persisted state visible while offline. */ }
    };
    refresh();
    const timer = window.setInterval(refresh, 8000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [data.setTasks, isLiveTask, taskId, task?.status]);

  if (!task) return <section className="panel empty-state"><h2>Task not found</h2><p>This task isn’t in this browser’s saved history.</p><Button onClick={() => navigate("/tasks")}>Back to task runs</Button></section>;

  const progress = task.source === "sample" || task.status === "Local only" ? null : task.progress ?? statusToProgress(task.status);
  const assignedAgents = task.agents || [];
  const exportReport = async () => {
    try {
      const report = isLiveTask ? await tasksApi.report(task.id) : { objective: task.title, status: task.status, summary: task.summary, note: "Local workspace record; no server execution report is available." };
      downloadJson(report, `${task.task_key || task.id}-report.json`);
      data.notify("Execution report downloaded");
    } catch (error) {
      data.notify(`Report unavailable: ${error.message}`);
    }
  };
  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(`${task.title}\n${task.summary || "No summary is available yet."}`);
      data.notify("Task summary copied");
    } catch {
      data.notify("Clipboard access is unavailable in this browser");
    }
  };

  return <>
    <button className="back-link" onClick={() => navigate("/tasks")}>← All task runs</button>
    <div className="detail-heading">
      <div>
        <div className="eyebrow">{task.task_key || task.id} <span className="dot-sep">·</span> {task.category || "Operational task"}</div>
        <h1>{task.title}</h1>
        <div className="detail-tags"><Status>{task.status}</Status>{task.source === "sample" && <span className="source-badge">Sample record</span>}<span>Created {task.created_at ? new Date(task.created_at).toLocaleString() : task.time || "time unavailable"}</span><span>Priority: {task.priority || "Normal"}</span></div>
      </div>
      <div className="intro-actions">{task.source === "local" && <Button onClick={async () => { const id = await data.retryTask(task); if (id) navigate(`/tasks/${id}`); }}>↻ Retry API submission</Button>}<Button variant="secondary" onClick={exportReport}>↓ Export report</Button></div>
    </div>
    <div className="detail-grid">
      <div className="main-stack">
        <section className="panel">
          <div className="panel-heading"><div><h3>Execution overview</h3><p>{isLiveTask ? "Task record from Operations API" : task.status === "Local only" ? "Request was not accepted by the API" : "Saved in this browser"}</p></div><span className={`running-live ${task.status === "Local only" ? "failed" : refreshing ? "checking" : ""}`}><i />{isLiveTask ? "API TASK" : task.status === "Local only" ? "NOT SUBMITTED" : "LOCAL"}</span></div>
          <TaskProgress progress={progress} status={task.status} summary={task.submission_error || task.summary || "No execution summary has been returned yet."} />
          {task.status === "Local only" && task.submission_error && <div className="submission-error"><b>Submission error</b><span>{task.submission_error}</span></div>}
          <div className="step-list">
            <div className="step"><span className={`step-check ${isLiveTask ? "done" : ""}`}>{isLiveTask ? "✓" : "1"}</span><div><b>{isLiveTask ? "Task accepted" : "Submission"}</b><small>{isLiveTask ? "Task record exists in the Operations API" : task.status === "Local only" ? "The API did not confirm this request." : "Saved in this browser workspace."}</small></div><span className="step-time">{task.created_at ? new Date(task.created_at).toLocaleTimeString() : task.time || "—"}</span></div>
            <div className="step"><span className={`step-check ${task.final_report ? "done" : ""}`}>{task.final_report ? "✓" : "2"}</span><div><b>Execution result</b><small>{task.final_report ? "Final report available" : "No final report returned yet"}</small></div><span className="step-time">{task.updated_at ? new Date(task.updated_at).toLocaleTimeString() : "—"}</span></div>
            <div className="step"><span className={`step-check ${task.final_report?.verification?.verified ? "done" : ""}`}>{task.final_report?.verification?.verified ? "✓" : "3"}</span><div><b>Outcome verification</b><small>{task.final_report?.verification?.verified ? "Independent verification passed." : task.status === "Local only" ? "Available after the task is accepted and executed." : task.final_report ? "This workflow did not require fulfillment verification." : "Verification result is pending."}</small></div><span className="step-time">—</span></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Execution report</h3><p>Information available for this task</p></div><button className="text-button" onClick={exportReport}>Download JSON ↓</button></div>
          {task.final_report ? <pre className="report-json">{JSON.stringify(task.final_report, null, 2)}</pre> : <p className="empty-small">{task.source === "sample" ? "This sample record does not contain an execution report." : isLiveTask ? "The API has not returned a final report for this task." : "No server execution report is available for this local record."}</p>}
          {!task.final_report && isLiveTask && <button className="button secondary" disabled={refreshing} onClick={async () => { setRefreshing(true); try { const report = await tasksApi.report(task.id); data.setTasks((items) => items.map((item) => item.id === task.id ? { ...item, final_report: report } : item)); data.notify("Final report loaded"); } catch (error) { data.notify(`Report not ready: ${error.message}`); } finally { setRefreshing(false); } }}>↻ Check for report</button>}
        </section>
      </div>
      <aside className="right-stack">
        <section className="panel"><div className="panel-heading"><div><h3>Assigned agent team</h3><p>{assignedAgents.length} agents recorded for this task</p></div></div>
          {assignedAgents.length ? assignedAgents.map((name) => { const agent = agentDirectory.find((item) => item[1].toLowerCase().startsWith(name.toLowerCase())) || agentDirectory[0]; const ran = task.final_report?.agent_results?.some((item) => item.agent === name); return <div className="assigned-agent" key={name}><span className="agent-mark" style={{ background: `${agent[4]}18`, color: agent[4] }}>{agent[0]}</span><div><b>{agent[1]}</b><small>{ran ? "Completed a recorded step" : "Planned for this task"}</small></div></div>; }) : <p className="empty-small">{task.status === "Local only" ? "No assignment was confirmed." : "Agent assignments have not been returned."}</p>}
        </section>
        <section className="panel report-card"><div className="report-symbol">✧</div><div className="eyebrow">TASK SUMMARY</div><h3>Current findings</h3><p>{task.summary || "No findings have been returned."}</p><button className="full-link" onClick={copySummary}>Copy summary <span>↗</span></button></section>
      </aside>
    </div>
  </>;
}
