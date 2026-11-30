import { useEffect, useState } from "react";
import { productsApi } from "../services/api";
import { Button, PageIntro } from "../components/common/UI";
import { downloadCsv } from "../utils/download";

const money = (value, currency) => currency ? new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value || 0) : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value || 0);

export default function Inventory({ data }) {
  const [view, setView] = useState("demand");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [demand, setDemand] = useState({ items: [], total: 0 });
  const [stock, setStock] = useState({ items: [], total: 0 });
  const [state, setState] = useState({ loading: true, error: "" });

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setState({ loading: true, error: "" });
      try {
        const [sales, inventory] = await Promise.all([productsApi.list({ q: query, offset, limit: 100 }), productsApi.inventory()]);
        if (active) { setDemand(sales); setStock(inventory); setState({ loading: false, error: "" }); }
      } catch {
        if (active) setState({ loading: false, error: "Product records are unavailable. Check the API connection." });
      }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, offset]);

  const rows = view === "demand" ? demand.items : stock.items.filter((item) => `${item.sku} ${item.name} ${item.warehouse}`.toLowerCase().includes(query.toLowerCase()));
  const currency = demand.items.find((item) => item.currency)?.currency;
  const titleView = view === "demand" ? "Sales demand" : "On-hand inventory";

  return <>
    <PageIntro eyebrow="PRODUCT OPERATIONS" title="Products & stock" description="Recorded product demand and the current warehouse quantities held in this database." action={<Button variant="secondary" disabled={!rows.length} onClick={() => downloadCsv(view === "demand" ? [["SKU", "Product", "Units sold", "Invoices", "Sales value", "Currency", "Last invoice"], ...rows.map((row) => [row.sku, row.name, row.units_sold, row.orders, row.sales_value, row.currency || "", row.last_order || ""]) ] : [["SKU", "Product", "On hand", "Reserved", "Available", "Reorder level", "Warehouse", "Last updated"], ...rows.map((row) => [row.sku, row.name, row.on_hand, row.reserved, row.available, row.reorder_level, row.warehouse, row.last_updated])], `enterpriseops-${view}.csv`)}>Export view</Button>} />
    <div className="ledger-toolbar product-toolbar"><div className="tabs">{[["demand", "Sales demand"], ["stock", `On hand · ${stock.total}`]].map(([key, label]) => <button key={key} className={view === key ? "selected" : ""} onClick={() => setView(key)}>{label}</button>)}</div><label className="search-box"><span aria-hidden="true">⌕</span><input aria-label={`Search ${titleView}`} placeholder="Search SKU or product" value={query} onChange={(event) => { setQuery(event.target.value); setOffset(0); }}/></label></div>
    <div className="data-source-line"><span className="source-mark"/>{view === "demand" ? <>UCI Online Retail II <span>·</span> demand aggregates from recorded invoice lines <span>·</span> <a href="https://doi.org/10.24432/C5BW33" target="_blank" rel="noreferrer">Dataset source ↗</a></> : <>Database warehouse stock <span>·</span> current quantity, reservation and reorder values</>}</div>
    {view === "demand" && <div className="ledger-summary"><div><small>Products in catalog</small><b>{demand.total.toLocaleString()}</b></div><div><small>Units sold · page</small><b>{rows.reduce((total, row) => total + row.units_sold, 0).toLocaleString()}</b></div><div><small>Invoices · page</small><b>{rows.reduce((total, row) => total + row.orders, 0).toLocaleString()}</b></div><div><small>Sales value · page</small><b>{money(rows.reduce((total, row) => total + row.sales_value, 0), currency)}</b></div></div>}
    <section className="ledger-table-wrap"><table><thead>{view === "demand" ? <tr><th>PRODUCT</th><th>SKU</th><th>UNITS SOLD</th><th>INVOICES</th><th>AVG. UNIT PRICE</th><th>RECORDED SALES</th><th>LAST INVOICE</th></tr> : <tr><th>PRODUCT</th><th>SKU</th><th>ON HAND</th><th>RESERVED</th><th>AVAILABLE</th><th>REORDER LEVEL</th><th>WAREHOUSE</th></tr>}</thead><tbody>{rows.map((item) => view === "demand" ? <tr key={item.sku}><td><b>{item.name}</b></td><td>{item.sku}</td><td>{item.units_sold.toLocaleString()}</td><td>{item.orders.toLocaleString()}</td><td>{money(item.average_price, currency)}</td><td><b>{money(item.sales_value, currency)}</b></td><td>{item.last_order ? new Date(item.last_order).toLocaleDateString() : "—"}</td></tr> : <tr key={`${item.warehouse}-${item.sku}`}><td><b>{item.name}</b></td><td>{item.sku}</td><td>{item.on_hand.toLocaleString()}</td><td>{item.reserved.toLocaleString()}</td><td><b>{item.available.toLocaleString()}</b></td><td>{item.reorder_level.toLocaleString()}</td><td>{item.warehouse}</td></tr>)}</tbody></table>
      {state.loading && <div className="ledger-state"><span className="loading-line"/>Loading product records</div>}
      {!state.loading && state.error && <div className="ledger-state ledger-error"><b>API unavailable</b><span>{state.error}</span></div>}
      {!state.loading && !state.error && rows.length === 0 && <div className="ledger-state">{view === "stock" ? "No warehouse inventory records are in the database yet." : "No sales records match this search."}</div>}
    </section>
    {view === "demand" && <div className="ledger-pagination"><span>{demand.total ? `${offset + 1}–${Math.min(offset + rows.length, demand.total)} of ${demand.total.toLocaleString()}` : "0 products"}</span><div><button disabled={offset === 0 || state.loading} onClick={() => setOffset(Math.max(0, offset - 100))}>← Previous</button><button disabled={offset + 100 >= demand.total || state.loading} onClick={() => setOffset(offset + 100)}>Next →</button></div></div>}
    {view === "demand" && rows.length > 0 && <div className="product-action"><div><b>Investigate product demand</b><span>Ask the operations agents for a sourced summary of historical sales.</span></div><Button onClick={() => data.createTask("Summarize the leading products by recorded unit sales in the UCI Online Retail II transaction history. Include the dataset source and distinguish historical demand from current stock.")}>Create analysis task</Button></div>}
  </>;
}
