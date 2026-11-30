export default function AgentCard({ role, index, runs, latestRun, onOpen }) {
  const lastUsed = latestRun?.created_at ? new Date(latestRun.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;
  return <article className="agent-directory-card" style={{ "--role-accent": role.color, "--role-index": index }}>
    <div className="agent-card-rail"><span className="agent-card-mark">{role.mark}</span><span className="agent-card-code">ROLE / {String(index + 1).padStart(2, "0")}</span><span className={`agent-card-group ${role.group.toLowerCase()}`}>{role.group}</span></div>
    <div className="agent-card-body">
      <h3>{role.name}</h3>
      <p>{role.description}</p>
      <div className="agent-card-data"><div><span>INPUT</span><small>{role.inputs}</small></div><div><span>OUTPUT</span><small>{role.outputs}</small></div></div>
    </div>
    <div className="agent-card-footline"><span><b>{runs}</b> recorded runs{lastUsed && <small> · Last {lastUsed}</small>}</span><button onClick={onOpen}>Open role <span aria-hidden="true">↗</span></button></div>
  </article>;
}
