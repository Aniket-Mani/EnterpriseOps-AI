import { useEffect, useState } from "react";
import { ordersApi } from "../services/api";
import { Button, Modal, PageIntro } from "../components/common/UI";
import Status from "../components/common/Status";
import { downloadCsv } from "../utils/download";

const money = (value, currency) => currency
  ? new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value || 0)
  : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value || 0);
const date = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";

export default function Orders({ data }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [selected, setSelected] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const limit = 30;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setState({ loading: true, error: "" });
      try {
        const next = await ordersApi.list({ q: query, status: filter, offset, limit });
        if (active) { setResult(next); setState({ loading: false, error: "" }); }
      } catch (error) {
        if (active) setState({ loading: false, error: "Orders are unavailable. Start the API and ensure the transaction dataset has been imported." });
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, filter, offset]);

  const setStatus = (value) => { setFilter(value); setOffset(0); };
  const rows = result.items || [];
  const currency = rows.find((row) => row.currency)?.currency;
  const totalValue = rows.reduce((sum, row) => sum + row.order_value, 0);

  return <>
    <PageIntro eyebrow="TRANSACTION HISTORY · 2009—2011" title="Orders" description="A searchable ledger of recorded customer invoices and line items." action={<Button variant="secondary" disabled={!rows.length} onClick={() => downloadCsv([["Invoice", "Customer", "Date", "Lines", "Units", "Amount", "Currency", "Country"], ...rows.map((row) => [row.order_number, row.customer_name, row.order_date, row.item_count, row.units, row.order_value, row.currency || "", row.country || ""])], "enterpriseops-orders.csv")}>Export view</Button>} />
    <div className="data-source-line"><span className="source-mark"/> UCI Online Retail II <span>·</span> {result.total.toLocaleString()} recorded invoices <span>·</span> amounts in {currency || "source currency"}</div>
    <div className="ledger-summary"><div><small>Invoices in view</small><b>{rows.length.toLocaleString()}</b></div><div><small>Units on these invoices</small><b>{rows.reduce((sum, row) => sum + row.units, 0).toLocaleString()}</b></div><div><small>Page value</small><b>{money(totalValue, currency)}</b></div><div className="summary-source">Real invoice records<br/><a href="https://doi.org/10.24432/C5BW33" target="_blank" rel="noreferrer">Source & license ↗</a></div></div>
    <div className="ledger-toolbar"><div className="tabs">{[["all", "All invoices"], ["confirmed", "Recorded sales"], ["cancelled", "Cancelled"]].map(([key, label]) => <button key={key} className={filter === key ? "selected" : ""} onClick={() => setStatus(key)}>{label}</button>)}</div><label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Search invoices" placeholder="Invoice or customer" value={query} onChange={(event) => { setQuery(event.target.value); setOffset(0); }}/></label></div>
    <section className="ledger-table-wrap"><table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>DATE</th><th>LINES</th><th>UNITS</th><th>INVOICE VALUE</th><th>STATUS</th><th/></tr></thead><tbody>{rows.map((order) => <tr key={order.id} onClick={() => setSelected(order)}><td><b className="order-reference">{order.order_number}</b><small className="ledger-sub">{order.country || "Transaction"}</small></td><td>{order.customer_name}</td><td>{date(order.order_date)}</td><td>{order.item_count}</td><td>{order.units.toLocaleString()}</td><td>{money(order.order_value, order.currency)}</td><td><Status>{order.status}</Status></td><td className="ledger-arrow">↗</td></tr>)}</tbody></table>
      {state.loading && <div className="ledger-state"><span className="loading-line"/>Loading transaction records</div>}
      {!state.loading && state.error && <div className="ledger-state ledger-error"><b>API unavailable</b><span>{state.error}</span></div>}
      {!state.loading && !state.error && rows.length === 0 && <div className="ledger-state">No invoice records match this view.</div>}
    </section>
    <div className="ledger-pagination"><span>{result.total ? `${offset + 1}–${Math.min(offset + rows.length, result.total)} of ${result.total.toLocaleString()}` : "0 invoices"}</span><div><button disabled={offset === 0 || state.loading} onClick={() => setOffset(Math.max(0, offset - limit))}>← Previous</button><button disabled={offset + limit >= result.total || state.loading} onClick={() => setOffset(offset + limit)}>Next →</button></div></div>
    {selected && <Modal title={selected.order_number} onClose={() => setSelected(null)}><div className="order-detail-head"><Status>{selected.status}</Status><h3>{selected.customer_name}</h3><p>{date(selected.order_date)}{selected.country ? ` · ${selected.country}` : ""} · {selected.units.toLocaleString()} units</p></div><div className="order-lines"><div className="order-line order-line-head"><span>PRODUCT</span><span>QTY</span><span>UNIT</span><span>LINE TOTAL</span></div>{selected.items.map((item, index) => <div className="order-line" key={`${item.sku}-${index}`}><span><b>{item.name}</b><small>{item.sku}</small></span><span>{item.quantity.toLocaleString()}</span><span>{money(item.unit_price, selected.currency)}</span><span>{money(item.unit_price * item.quantity, selected.currency)}</span></div>)}<div className="order-total"><span>Invoice total</span><b>{money(selected.order_value, selected.currency)}</b></div></div><footer><Button variant="secondary" onClick={() => setSelected(null)}>Close</Button><Button onClick={() => { const item = selected; setSelected(null); data.createTask(`Review historical invoice ${item.order_number} for ${item.customer_name}; summarize its recorded line items and flag anomalies.`, "normal"); }}>Create investigation</Button></footer></Modal>}
  </>;
}
