import { useEffect, useState } from "react";
import { Button, PageIntro } from "../components/common/UI";
import { API, systemApi } from "../services/api";
import { getCurrentUser, saveCurrentUser } from "../services/auth";
import { readStorage, writeStorage } from "../utils/storage";

const DEFAULTS = {
  workspaceName: "Acme Corporation",
  timezone: "Asia/Kolkata",
  currency: "USD",
  taskNotifications: false,
};
const SECTIONS = ["Workspace", "Appearance", "Notifications", "Connections"];

export default function Settings({ data }) {
  const [tab, setTab] = useState("Workspace");
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...readStorage("eo.settings", {}) }));
  const [profile, setProfile] = useState(() => getCurrentUser());
  const [connection, setConnection] = useState(data.systemStatus);
  const [saved, setSaved] = useState(true);
  useEffect(() => { document.documentElement.dataset.theme = settings.themeDark ? "dark" : "light"; }, [settings.themeDark]);
  const update = (key, value) => { setSettings((current) => ({ ...current, [key]: value })); setSaved(false); };

  const save = () => {
    writeStorage("eo.settings", settings);
    saveCurrentUser(profile);
    setSaved(true);
    data.notify("Workspace preferences saved in this browser");
  };

  const checkConnection = async () => {
    setConnection("checking");
    try { await systemApi.health(); setConnection("connected"); data.notify("Operations API is reachable"); }
    catch { setConnection("offline"); data.notify("Operations API could not be reached"); }
  };

  const toggle = (key, label, description) => <label className="setting-option" key={key}>
    <span><b>{label}</b><small>{description}</small></span>
    <input type="checkbox" checked={settings[key]} onChange={(event) => update(key, event.target.checked)} /><i />
  </label>;

  return <>
    <PageIntro eyebrow="PREFERENCES" title="Workspace settings" description="Set workspace details, appearance and notifications." />
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">{SECTIONS.map((section) => <button className={tab === section ? "selected" : ""} key={section} onClick={() => setTab(section)}>{section}</button>)}</nav>
      <section className="panel settings-panel">
        <div className="settings-title"><h3>{tab}</h3><p>{tab === "Workspace" ? "Organization profile and regional preferences." : `Configure ${tab.toLowerCase()} for this browser workspace.`}</p></div>
        {tab === "Workspace" && <>
          <label className="field-label" htmlFor="workspace-name">Workspace name</label><input id="workspace-name" className="form-input" value={settings.workspaceName} onChange={(event) => update("workspaceName", event.target.value)} />
          <label className="field-label" htmlFor="workspace-timezone">Default timezone</label><select id="workspace-timezone" className="form-input" value={settings.timezone} onChange={(event) => update("timezone", event.target.value)}><option value="Asia/Kolkata">Asia/Kolkata (IST)</option><option value="UTC">UTC</option><option value="America/Los_Angeles">America/Los_Angeles (PST)</option><option value="Europe/London">Europe/London (GMT)</option></select>
          <label className="field-label" htmlFor="workspace-currency">Default currency</label><select id="workspace-currency" className="form-input" value={settings.currency} onChange={(event) => update("currency", event.target.value)}><option value="USD">USD — US Dollar</option><option value="INR">INR — Indian Rupee</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option></select>
          <label className="field-label" htmlFor="profile-name">Your display name</label><input id="profile-name" className="form-input" value={profile.name} onChange={(event) => { setProfile((current) => ({ ...current, name: event.target.value, initials: event.target.value.split(/\s+/).filter(Boolean).map((word) => word[0]).join("").slice(0, 2).toUpperCase() })); setSaved(false); }} />
        </>}
        {tab === "Appearance" && <div className="settings-options">{toggle("themeDark", "Use dark appearance", "Apply the dark workspace palette on this browser.")}</div>}
        {tab === "Notifications" && <div className="settings-options">{toggle("taskNotifications", "Notify me when a task needs review", "Show an in-app notification when an approval arrives.")}</div>}
        {tab === "Connections" && <div className="connection-card"><div className={`connection-indicator ${connection}`}><i />{connection === "connected" ? "Connected" : connection === "checking" ? "Checking" : "Unavailable"}</div><p>Operations API</p><code>{API || "Same origin · Vite development proxy"}</code><small>Task creation, approval decisions, transaction history, product demand and warehouse inventory use the Operations API.</small><Button variant="secondary" onClick={checkConnection} disabled={connection === "checking"}>↻ Test connection</Button></div>}
        <div className="settings-footer"><span>{saved ? "All changes saved on this browser" : "Unsaved changes"}</span><Button onClick={save} disabled={saved}>Save changes</Button></div>
      </section>
    </div>
  </>;
}
