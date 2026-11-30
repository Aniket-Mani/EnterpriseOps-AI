import { NavLink } from "react-router-dom";
import { Icon } from "../common/UI";
import { getCurrentUser } from "../../services/auth";
import { readStorage } from "../../utils/storage";
import brandMark from "../../assets/enterpriseops-mark.svg";

export default function Sidebar({ tasks, approvals, collapsed = false, onToggle, mobileOpen = false, onClose, recordCounts = {} }) {
  const user = getCurrentUser();
  const workspace = readStorage("eo.settings", { workspaceName: "Acme Corporation" });
  const pending = approvals.filter((approval) => approval.status === "Pending" && approval.source === "api").length;
  const active = tasks.filter((task) => task.status === "Running" && task.source === "api").length;
  return <aside id="primary-navigation" aria-label="Primary navigation" className={`sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}>
    <div className="sidebar-brand-row"><NavLink className="brand" to="/" title="EnterpriseOps" onClick={onClose}><img className="brand-image" src={brandMark} alt=""/><div><b>EnterpriseOps</b><small>INTELLIGENCE PLATFORM</small></div></NavLink><button className="sidebar-toggle" onClick={mobileOpen ? onClose : onToggle} aria-label={mobileOpen ? "Close navigation" : collapsed ? "Expand navigation" : "Collapse navigation"} title={mobileOpen ? "Close navigation" : collapsed ? "Expand navigation" : "Collapse navigation"}><Icon name={mobileOpen ? "close" : collapsed ? "expand" : "collapse"}/></button></div>
    <div className="workspace" title={workspace.workspaceName || "Acme Corporation"}><span className="workspace-logo">{(workspace.workspaceName || "A").slice(0, 1).toUpperCase()}</span><span><b>{workspace.workspaceName || "Acme Corporation"}</b><small>Operations workspace</small></span></div>
    <div className="nav-caption">WORKSPACE</div>
    <nav className="nav-list">
      <NavLink end to="/" title="Overview" onClick={onClose}><Icon name="overview"/><span className="nav-label">Overview</span></NavLink>
      <NavLink to="/tasks" title="Task runs" onClick={onClose}><Icon name="tasks"/><span className="nav-label">Task runs</span>{active > 0 && <span className="nav-badge">{active}</span>}</NavLink>
      <NavLink to="/approvals" title="Approvals" onClick={onClose}><Icon name="approvals"/><span className="nav-label">Approvals</span>{pending > 0 && <span className="nav-badge amber">{pending}</span>}</NavLink>
      <NavLink to="/audit" title="Audit log" onClick={onClose}><Icon name="audit"/><span className="nav-label">Audit log</span></NavLink>
      <div className="nav-caption section-caption">OPERATIONS</div>
      <NavLink to="/orders" title="Orders" onClick={onClose}><Icon name="orders"/><span className="nav-label">Orders</span>{recordCounts.orders > 0 && <span className="nav-badge quiet">{recordCounts.orders > 999 ? `${Math.floor(recordCounts.orders / 1000)}k` : recordCounts.orders}</span>}</NavLink><NavLink to="/inventory" title="Products & stock" onClick={onClose}><Icon name="inventory"/><span className="nav-label">Products & stock</span>{recordCounts.products > 0 && <span className="nav-badge quiet">{recordCounts.products > 999 ? `${Math.floor(recordCounts.products / 1000)}k` : recordCounts.products}</span>}</NavLink>
      <div className="nav-caption section-caption">INTELLIGENCE</div>
      <NavLink to="/agents" title="Agent team" onClick={onClose}><Icon name="agents"/><span className="nav-label">Agent team</span></NavLink><NavLink to="/reports" title="Reports" onClick={onClose}><Icon name="reports"/><span className="nav-label">Reports</span></NavLink>
    </nav>
    <div className="sidebar-bottom"><NavLink to="/settings" title="Settings" onClick={onClose}><Icon name="settings"/><span className="nav-label">Settings</span></NavLink><div className="profile"><div className="avatar">{user.initials}</div><div><b>{user.name}</b><small>{user.role}</small></div></div></div>
  </aside>;
}
