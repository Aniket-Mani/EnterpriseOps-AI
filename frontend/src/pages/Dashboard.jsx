import { useNavigate } from "react-router-dom";
import { TaskComposer, TaskTable } from "../components/common/UI";
import StatCard from "../components/dashboard/StatCard";

export default function Dashboard({ data }) {
  const navigate = useNavigate();
  const running = data.tasks.find((task) => task.status === "Running" && task.source === "api");
  const pending = data.approvals.filter((approval) => approval.status === "Pending");
  const confirmedPending = pending.filter((approval) => approval.source === "api").length;
  const apiTasks = data.tasks.filter((task) => task.source === "api").length;
  const activeCount = data.tasks.filter((task) => task.status === "Running" && task.source === "api").length;

  return <>
    <div className="overview-heading"><div><div className="eyebrow">ENTERPRISE OPERATIONS · LIVE</div><h1>Overview</h1></div><TaskComposer compact onSubmit={async (objective, priority) => { const id = await data.createTask(objective, priority); navigate(`/tasks/${id}`); }} /></div>
    <section className="operations-canvas" aria-label="Operations status">
      <img className="operations-image" src="/operations-floor.png" alt="Distribution center floor with packages on a conveyor" />
      <div className="operations-image-shade" />
      <div className="operations-canvas-copy"><span className="canvas-kicker"><i/> {data.systemStatus === "connected" ? "OPERATIONS API ONLINE" : data.systemStatus === "checking" ? "CONNECTING TO OPERATIONS API" : "OPERATIONS API OFFLINE"}</span><h2>{running ? "Execution in progress" : "Your operations floor"}</h2><p>{running ? running.title : "Task runs, approvals, and inventory activity in one place."}</p>{running && <button className="canvas-action" onClick={() => navigate(`/tasks/${running.id}`)}>Open active task <span aria-hidden="true">↗</span></button>}</div>
      <div className="operations-image-stamp"><span>EO</span><small>CONTROL<br/>ROOM</small></div>
    </section>
    <div className="stats-grid stats-ledger">
      <StatCard label="Active tasks" value={activeCount} delta="In execution" icon="↗" color="violet" />
      <StatCard label="Approvals" value={confirmedPending} delta="Waiting for review" icon="✓" color="orange" />
      <StatCard label="Task records" value={apiTasks} delta="Connected to API" icon="▤" color="blue" />
      <StatCard label="Connection" value={data.systemStatus === "connected" ? "Online" : data.systemStatus === "checking" ? "Checking" : "Offline"} delta="Operations service" icon="⌁" color={data.systemStatus === "connected" ? "green" : "orange"} />
    </div>
    <div className="operations-columns">
      <section className="task-feed"><div className="section-heading"><div><div className="eyebrow">WORK QUEUE</div><h2>Recent tasks</h2></div><button className="text-button" onClick={() => navigate("/tasks")}>All tasks <span aria-hidden="true">→</span></button></div><TaskTable tasks={data.tasks.slice(0, 6)} compact onOpen={(id) => navigate(`/tasks/${id}`)} /></section>
      <aside className="approval-feed"><div className="section-heading"><div><div className="eyebrow">HUMAN REVIEW</div><h2>Approvals</h2></div><span className="feed-count">{confirmedPending.toString().padStart(2, "0")}</span></div>{pending.filter((approval) => approval.source === "api").slice(0, 4).map((approval) => <button className="approval-feed-row" key={approval.id} onClick={() => navigate("/approvals")}><span className="approval-feed-line"/><span className="approval-feed-copy"><b>{approval.title}</b><small>{approval.requestedBy} · {approval.time}</small></span><span className="row-arrow" aria-hidden="true">→</span></button>)}{confirmedPending === 0 && <p className="empty-small">Nothing waiting for review.</p>}<button className="full-link" onClick={() => navigate("/approvals")}>Open queue <span aria-hidden="true">→</span></button></aside>
    </div>
  </>;
}
