import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { ordersApi, productsApi } from "../../services/api";

export default function MainLayout({ children, data }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("eo.navCollapsed") === "true"; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [recordCounts, setRecordCounts] = useState({ orders: null, products: null });

  useEffect(() => { try { localStorage.setItem("eo.navCollapsed", String(collapsed)); } catch { /* Storage is optional. */ } }, [collapsed]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mobileOpen]);
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [orders, products] = await Promise.all([ordersApi.list({ limit: 1 }), productsApi.list({ limit: 1 })]);
        if (active) setRecordCounts({ orders: orders.total, products: products.total });
      } catch { if (active) setRecordCounts({ orders: null, products: null }); }
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  return <div className={`app-shell${collapsed ? " nav-collapsed" : ""}${mobileOpen ? " nav-mobile-open" : ""}`}>
    <Sidebar tasks={data.tasks} approvals={data.approvals} collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} recordCounts={recordCounts}/>
    {mobileOpen && <button className="mobile-nav-backdrop" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} />}
    <main className="main"><Header onMenu={() => setMobileOpen(true)} mobileOpen={mobileOpen} systemStatus={data.systemStatus} approvalCount={data.approvals.filter((approval) => approval.status === "Pending" && approval.source === "api").length}/><div className="content">{children}</div></main>
    {data.toast && <div className="toast"><span>✓</span>{data.toast}</div>}
  </div>;
}
