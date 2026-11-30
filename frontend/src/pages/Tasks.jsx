import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageIntro, TaskComposer, TaskTable } from "../components/common/UI";
import { downloadCsv } from "../utils/download";

export default function Tasks({ data }) {
  const [filter, setFilter] = useState("All tasks");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const pageSize = 10;
  const filters = ["All tasks", ...new Set(data.tasks.map((task) => task.status))];
  const list = useMemo(() => data.tasks.filter((task) => (filter === "All tasks" || task.status === filter) && `${task.title} ${task.id} ${task.task_key || ""}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => {
    const aDate = Date.parse(a.created_at || ""), bDate = Date.parse(b.created_at || "");
    if (Number.isFinite(aDate) && Number.isFinite(bDate)) return sort === "oldest" ? aDate - bDate : bDate - aDate;
    if (Number.isFinite(aDate) !== Number.isFinite(bDate)) return sort === "oldest" ? (Number.isFinite(aDate) ? 1 : -1) : (Number.isFinite(aDate) ? -1 : 1);
    const position = data.tasks.indexOf(a) - data.tasks.indexOf(b);
    return sort === "oldest" ? -position : position;
  }), [data.tasks, filter, search, sort]);
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const pageRows = list.slice((page - 1) * pageSize, page * pageSize);
  const exportList = () => downloadCsv([["Task ID", "Objective", "Status", "Category", "Priority", "Created"], ...list.map((task) => [task.task_key || task.id, task.title, task.status, task.category, task.priority, task.created_at || task.time])], "enterpriseops-task-history.csv");

  return <>
    <PageIntro eyebrow="WORKSPACE / TASKS" title="Task runs" description="Search, review, or create an operational task." action={<div className="intro-actions"><button className="button secondary" onClick={exportList}>Export</button><TaskComposer compact onSubmit={async (objective, priority) => { const id = await data.createTask(objective, priority); navigate(`/tasks/${id}`); }} /></div>} />
    <div className="toolbar"><div className="tabs">{filters.map((value) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => { setFilter(value); setPage(1); }}>{value}{value === "All tasks" && <span>{data.tasks.length}</span>}</button>)}</div><label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Search tasks" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search task or ID" /></label></div>
    <div className="table-controls"><span>{list.length} records</span><label>Sort by <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></div>
    <section className="panel table-panel"><TaskTable tasks={pageRows} onOpen={(id) => navigate(`/tasks/${id}`)} />{list.length === 0 && <div className="empty-state">No tasks match this filter.</div>}<div className="table-footer">Showing <b>{list.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, list.length)}</b> of {list.length} task records <div className="pagination"><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button><span>Page {page} of {pageCount}</span><button aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>→</button></div></div></section>
  </>;
}
