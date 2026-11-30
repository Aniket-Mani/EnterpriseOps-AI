import { NavLink, useLocation } from "react-router-dom";
import { Icon } from "../common/UI";

const titles = { "/": "Overview", "/tasks": "Task runs", "/approvals": "Approvals", "/audit": "Audit log", "/orders": "Orders", "/inventory": "Products & stock", "/agents": "Agent team", "/reports": "Reports & insights", "/settings": "Workspace settings" };

export default function Header({ onMenu, mobileOpen, systemStatus, approvalCount }) {
  const location = useLocation();
  const title = location.pathname.startsWith("/tasks/") ? "Task details" : titles[location.pathname] || "EnterpriseOps";
  return <header className="topbar"><div className="topbar-leading"><button className="mobile-menu-button" onClick={onMenu} aria-expanded={mobileOpen} aria-controls="primary-navigation" aria-label={mobileOpen ? "Navigation menu open" : "Open navigation menu"}><Icon name="menu"/></button><div className="crumb">Workspace <span>/</span> {title}</div></div>
    <div className="top-actions"><div className={`connected ${systemStatus}`}><i />{systemStatus === "connected" ? "API connected" : systemStatus === "checking" ? "Connecting" : "API unavailable"}</div><NavLink className="square-button notification-link" to="/approvals" aria-label={`Open approvals${approvalCount ? `, ${approvalCount} waiting` : ""}`}><Icon name="notification"/>{approvalCount > 0 && <i />}</NavLink></div>
  </header>;
}
