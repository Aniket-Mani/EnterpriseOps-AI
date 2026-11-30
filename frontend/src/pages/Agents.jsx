import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AgentCard from "../components/agents/AgentCard";
import { Button, Modal, PageIntro, TaskComposer } from "../components/common/UI";
import { downloadCsv } from "../utils/download";

const roles = [
  { id: "orchestrator", name: "Orchestrator", group: "Coordination", mark: "O", color: "#7468e8", description: "Turns an objective into a bounded plan and routes work to the right specialists.", inputs: "Objective, priority, and optional task context", outputs: "Validated execution plan and consolidated report", guardrail: "Rejects invalid dependencies; never performs operational writes.", objective: "Review current operations priorities and summarize the most important investigation." },
  { id: "order", name: "Order agent", group: "Specialist", mark: "OR", color: "#4388d7", description: "Reads order records and historical transactions to explain status, products, and sales activity.", inputs: "Order reference or a question about recorded sales", outputs: "Order facts, line items, and attributed sales analysis", guardrail: "Uses persisted records and reports when an order cannot be found.", objective: "Summarize the products recorded in our historical sales and identify the most frequently sold." },
  { id: "inventory", name: "Inventory agent", group: "Specialist", mark: "IN", color: "#198b68", description: "Checks recorded warehouse balances against requested quantities and reorder points.", inputs: "SKU and quantity, or an inventory overview request", outputs: "Available, reserved, and shortfall quantities", guardrail: "Does not infer stock from sales or change inventory balances.", objective: "Review current on-hand inventory and report any SKUs below their reorder point." },
  { id: "procurement", name: "Procurement agent", group: "Specialist", mark: "PR", color: "#c47a2c", description: "Evaluates supplier options for shortages identified by inventory analysis.", inputs: "Verified inventory shortfalls", outputs: "Matching supplier and purchase-option findings", guardrail: "Investigates options only; purchase orders are not placed.", objective: "Review supplier options for any products with an inventory shortfall." },
  { id: "fulfillment", name: "Fulfillment agent", group: "Specialist", mark: "FU", color: "#bd668c", description: "Evaluates whether an order can be fulfilled from recorded stock and procurement findings.", inputs: "Exact order reference plus order and inventory results", outputs: "Readiness assessment and a fulfillment recommendation", guardrail: "Requires independent verification and human approval; never ships or allocates stock.", objective: "Evaluate fulfillment readiness for order " , requiresOrder: true },
  { id: "verification", name: "Verification agent", group: "Specialist", mark: "VE", color: "#4a8e8a", description: "Independently checks a fulfillment recommendation against its source records.", inputs: "Fulfillment recommendation and supporting investigation results", outputs: "Verification result and any discrepancies", guardrail: "Cannot approve or execute the action being reviewed.", objective: "Verify the latest fulfillment recommendation against its source order and inventory records." },
];

const filters = ["All roles", "Coordination", "Specialist"];

function getRoleRuns(tasks) {
  const usage = Object.fromEntries(roles.map((role) => [role.id, []]));
  for (const task of tasks) {
    const steps = Object.values(task.final_report?.step_results || {});
    for (const step of steps) {
      if (step?.agent && usage[step.agent]) usage[step.agent].push(task);
    }
    if (task.final_report?.execution_plan && usage.orchestrator) usage.orchestrator.push(task);
  }
  return usage;
}

export default function Agents({ data }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("All roles");
  const [search, setSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState(null);
  const [objective, setObjective] = useState("");
  const [priority, setPriority] = useState("normal");
  const [submitting, setSubmitting] = useState(false);
  const usage = useMemo(() => getRoleRuns(data.tasks), [data.tasks]);
  const visibleRoles = roles.filter((role) => (filter === "All roles" || role.group === filter)
    && `${role.name} ${role.description} ${role.inputs}`.toLowerCase().includes(search.trim().toLowerCase()));
  const apiTasks = data.tasks.filter((task) => task.source === "api");
  const rolesUsed = roles.filter((role) => usage[role.id].length > 0).length;
  const recentTasks = apiTasks.slice(0, 4);

  const openRole = (role) => { setSelectedRole(role); setObjective(role.objective); setPriority("normal"); };
  const createRoleTask = async (event) => {
    event.preventDefault();
    if (!selectedRole || submitting || objective.trim().length < 10) return;
    if (selectedRole.requiresOrder && !/\b(?:ORD|UCI(?:09|10)?)-[A-Z0-9]+\b/i.test(objective)) return;
    setSubmitting(true);
    try {
      const id = await data.createTask(objective.trim(), priority);
      setSelectedRole(null);
      navigate(`/tasks/${id}`);
    } finally { setSubmitting(false); }
  };

  return <>
    <PageIntro eyebrow="WORKFLOW DIRECTORY" title="Agent team" description="Launch a focused investigation or review what each role can do." action={<div className="intro-actions"><Button variant="secondary" onClick={() => downloadCsv([["Role", "Group", "Scope", "Inputs", "Outputs", "Guardrail"], ...roles.map((role) => [role.name, role.group, role.description, role.inputs, role.outputs, role.guardrail])], "enterpriseops-agent-roles.csv")}>Export roles</Button><TaskComposer compact onSubmit={async (text, taskPriority) => { const id = await data.createTask(text, taskPriority); navigate(`/tasks/${id}`); }} /></div>} />

    <section className="agent-command" aria-label="Agent workspace overview">
      <div className="agent-command-title"><span className="eyebrow">WORKFLOW CAPACITY</span><h2>Six roles. One accountable run history.</h2></div>
      <div className="agent-command-metrics">
        <div><b>{roles.length.toString().padStart(2, "0")}</b><span>Workflow roles</span></div>
        <div><b>{apiTasks.length}</b><span>Recorded tasks</span></div>
        <div><b>{rolesUsed}</b><span>Roles used in loaded history</span></div>
      </div>
    </section>

    <div className="agent-directory-tools">
      <div className="agent-filters" role="tablist" aria-label="Filter agent roles">
        {filters.map((item) => <button key={item} role="tab" aria-selected={filter === item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}{item === "All roles" && <span>{roles.length}</span>}</button>)}
      </div>
      <label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Search roles" placeholder="Search roles or capabilities" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    </div>

    <div className="agent-role-grid">
      {visibleRoles.map((role, index) => <AgentCard key={role.id} role={role} index={index} runs={usage[role.id].length} latestRun={usage[role.id][0]} onOpen={() => openRole(role)} />)}
      {visibleRoles.length === 0 && <div className="agent-empty">No roles match “{search}”.</div>}
    </div>

    <section className="agent-activity">
      <div className="agent-activity-heading"><div><span className="eyebrow">EXECUTION HISTORY</span><h2>Recent task runs</h2></div><button className="text-button" onClick={() => navigate("/tasks")}>View all runs <span>→</span></button></div>
      {recentTasks.length ? <div className="agent-run-list">{recentTasks.map((task) => <button className="agent-run-row" key={task.id} onClick={() => navigate(`/tasks/${task.id}`)}><span className="agent-run-id">{task.task_key || task.id}</span><span className="agent-run-title">{task.title}</span><span className={`agent-run-status ${task.status.toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span><span className="agent-run-arrow">↗</span></button>)}</div> : <p className="agent-activity-empty">Completed and active API runs will appear here.</p>}
    </section>

    {selectedRole && <Modal title={selectedRole.name} onClose={() => !submitting && setSelectedRole(null)}>
      <div className="role-detail"><span className="role-detail-mark" style={{ color: selectedRole.color, background: `${selectedRole.color}15` }}>{selectedRole.mark}</span><div><span className="eyebrow">{selectedRole.group.toUpperCase()} ROLE</span><p>{selectedRole.description}</p></div></div>
      <div className="role-specs"><div><span>INPUTS</span><p>{selectedRole.inputs}</p></div><div><span>OUTPUT</span><p>{selectedRole.outputs}</p></div><div className="role-guardrail"><span>GUARDRAIL</span><p>{selectedRole.guardrail}</p></div></div>
      <form className="role-task-form" onSubmit={createRoleTask}>
        <label className="field-label" htmlFor="role-objective">Task objective</label>
        <textarea id="role-objective" className="objective-input" value={objective} maxLength={2000} minLength={10} onChange={(event) => setObjective(event.target.value)} required />
        <div className="role-form-bottom"><label className="field-label" htmlFor="role-priority">Priority<select id="role-priority" className="form-input" value={priority} onChange={(event) => setPriority(event.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></label><span>{usage[selectedRole.id].length} recorded runs in loaded history</span></div>
        {selectedRole.requiresOrder && <small className="role-hint">Enter an exact order reference such as ORD-1042 or UCI-12345 to continue.</small>}
        <footer><Button type="button" variant="secondary" disabled={submitting} onClick={() => setSelectedRole(null)}>Cancel</Button><Button type="submit" disabled={submitting || objective.trim().length < 10 || (selectedRole.requiresOrder && !/\b(?:ORD|UCI(?:09|10)?)-[A-Z0-9]+\b/i.test(objective))}>{submitting ? "Submitting…" : <>Create task <span>→</span></>}</Button></footer>
      </form>
    </Modal>}
  </>;
}
