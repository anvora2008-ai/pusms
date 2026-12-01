import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { InvoiceForm } from "@/components/forms/invoice-form";
import { ConfirmDialog, EmptyState, Field, Modal, PageHeader, SearchBox, SortButton, TablePagination, inputClass } from "@/components/ui/composite";
import { Panel, StatusBadge } from "@/components/finance-ui";
import { deleteInvoice } from "@/lib/services";
import { formatDate, formatLKR, paymentMethodLabel, summarizeInvoices } from "@/lib/finance";
import type { InvoiceSummary, InvoiceStatus } from "@/types";

export const Route = createFileRoute("/invoices")({
  head: () => ({ meta: [
    { title: "Purchasing & Invoices | AMi Purchasing" }, { name: "description", content: "Record, filter and reconcile AMi Technologies purchase invoices with automatic balance tracking." },
    { property: "og:title", content: "Purchasing & Invoices | AMi Purchasing" }, { property: "og:description", content: "Accurate invoice settlement from cash, bank transfers and cleared cheques." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: InvoicesPage,
});

const PAGE_SIZE = 9;
type SortKey = "code" | "date" | "amount" | "balance";

function InvoicesPage() {
  const { data } = useAppData();
  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InvoiceSummary | null>(null);
  const [viewing, setViewing] = useState<InvoiceSummary | null>(null);
  const [deleting, setDeleting] = useState<InvoiceSummary | null>(null);
  const summaries = useMemo(() => summarizeInvoices(data), [data]);
  const supplierName = (id: string) => data.suppliers.find((supplier) => supplier.id === id)?.name ?? "Unknown supplier";

  const rows = useMemo(() => summaries.filter((invoice) => {
    const supplier = supplierName(invoice.supplierId);
    return `${invoice.code} ${invoice.invoiceNumber} ${invoice.description} ${supplier}`.toLowerCase().includes(search.toLowerCase()) &&
      (!supplierId || invoice.supplierId === supplierId) && (!status || invoice.status === status) &&
      (!from || invoice.purchaseDate >= from) && (!to || invoice.purchaseDate <= to);
  }).sort((a, b) => {
    const comparison = sort === "code" ? a.code.localeCompare(b.code) : sort === "date" ? a.purchaseDate.localeCompare(b.purchaseDate) : sort === "amount" ? a.amount - b.amount : a.balance - b.balance;
    return direction === "asc" ? comparison : -comparison;
  }), [summaries, search, supplierId, status, from, to, sort, direction, data.suppliers]);
  useEffect(() => setPage(1), [search, supplierId, status, from, to]);
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changeSort(next: SortKey) {
    if (sort === next) setDirection(direction === "asc" ? "desc" : "asc");
    else { setSort(next); setDirection("asc"); }
  }
  async function confirmDelete() {
    if (!deleting) return;
    try { await deleteInvoice(deleting.id); toast.success("Invoice deleted."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete invoice."); }
    setDeleting(null);
  }
  const clearFilters = () => { setSearch(""); setSupplierId(""); setStatus(""); setFrom(""); setTo(""); };
  const viewingDirect = viewing ? data.paymentAllocations.filter((allocation) => allocation.invoiceId === viewing.id) : [];
  const viewingCheques = viewing ? data.chequeAllocations.filter((allocation) => allocation.invoiceId === viewing.id) : [];

  return (
    <>
      <PageHeader title="Purchasing & invoices" description="Track every purchase from original amount to final successful settlement." actions={<button onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Record invoice</button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">{(["Pending", "Partial", "Achieved"] as InvoiceStatus[]).map((item) => { const matches = summaries.filter((invoice) => invoice.status === item); return <div key={item} className="flex items-center justify-between rounded-xl border border-border bg-card p-4 shadow-soft"><div><p className="text-xs text-muted-foreground">{item} invoices</p><p className="mt-1 text-xl font-bold">{matches.length}</p></div><div className="text-right"><StatusBadge status={item} /><p className="mt-2 text-xs font-semibold text-financial text-muted-foreground">{formatLKR(matches.reduce((sum, invoice) => sum + (item === "Achieved" ? invoice.amount : invoice.balance), 0))}</p></div></div>; })}</div>
      <Panel>
        <div className="grid gap-3 border-b border-border p-4 xl:grid-cols-[1fr_180px_150px_145px_145px_auto]"><SearchBox value={search} onChange={setSearch} placeholder="Search invoices…" /><select className={inputClass} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">All suppliers</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select><select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option>Pending</option><option>Partial</option><option>Achieved</option></select><Field label="From"><input type="date" className={inputClass} value={from} onChange={(event) => setFrom(event.target.value)} /></Field><Field label="To"><input type="date" className={inputClass} value={to} onChange={(event) => setTo(event.target.value)} /></Field><button onClick={clearFilters} className="self-end rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-primary">Clear</button></div>
        {visible.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3"><SortButton label="Invoice" active={sort === "code"} direction={direction} onClick={() => changeSort("code")} /></th><th className="px-3 py-3 font-medium">Supplier</th><th className="px-3 py-3"><SortButton label="Purchase date" active={sort === "date"} direction={direction} onClick={() => changeSort("date")} /></th><th className="px-3 py-3 text-right"><SortButton label="Amount" active={sort === "amount"} direction={direction} onClick={() => changeSort("amount")} /></th><th className="px-3 py-3 text-right font-medium">Paid</th><th className="px-3 py-3 text-right"><SortButton label="Balance" active={sort === "balance"} direction={direction} onClick={() => changeSort("balance")} /></th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-border">{visible.map((invoice) => <tr key={invoice.id} className="hover:bg-muted/35"><td className="px-5 py-4"><p className="font-semibold">{invoice.code}</p><p className="mt-0.5 text-xs text-muted-foreground">{invoice.invoiceNumber || "No external ref."}</p></td><td className="max-w-40 truncate px-3 py-4">{supplierName(invoice.supplierId)}</td><td className="px-3 py-4 text-xs text-muted-foreground">{formatDate(invoice.purchaseDate)}</td><td className="px-3 py-4 text-right font-semibold text-financial">{formatLKR(invoice.amount)}</td><td className="px-3 py-4 text-right font-semibold text-financial text-success">{formatLKR(invoice.paid)}</td><td className="px-3 py-4 text-right font-bold text-financial">{formatLKR(invoice.balance)}</td><td className="px-3 py-4"><StatusBadge status={invoice.status} /></td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button aria-label={`View ${invoice.code}`} onClick={() => setViewing(invoice)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Eye className="h-4 w-4" /></button><button aria-label={`Edit ${invoice.code}`} onClick={() => { setEditing(invoice); setFormOpen(true); }} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${invoice.code}`} onClick={() => setDeleting(invoice)} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div><TablePagination page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} /></> : <EmptyState icon={<FileText className="h-7 w-7" />} title={rows.length === 0 && summaries.length ? "No invoices match these filters" : "No invoices recorded"} description={summaries.length ? "Clear or adjust the filters to see more invoices." : "Record your first purchase invoice to begin tracking supplier balances."} action={<button onClick={() => summaries.length ? clearFilters() : setFormOpen(true)} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{summaries.length ? "Clear filters" : "Record invoice"}</button>} />}
      </Panel>
      <InvoiceForm open={formOpen} onOpenChange={setFormOpen} invoice={editing} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title={`Delete ${deleting?.code ?? "invoice"}?`} description="Only invoices with no payment allocation history can be deleted. This action cannot be undone." onConfirm={confirmDelete} />
      <Modal open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)} title={viewing ? `${viewing.code} · Invoice details` : "Invoice details"} description={viewing ? `${supplierName(viewing.supplierId)} · ${formatDate(viewing.purchaseDate)}` : undefined}>
        {viewing && <div className="grid gap-5"><div className="grid grid-cols-3 gap-3 rounded-lg bg-muted p-4"><div><p className="text-xs text-muted-foreground">Invoice amount</p><p className="mt-1 font-bold text-financial">{formatLKR(viewing.amount)}</p></div><div><p className="text-xs text-muted-foreground">Successfully paid</p><p className="mt-1 font-bold text-financial text-success">{formatLKR(viewing.paid)}</p></div><div><p className="text-xs text-muted-foreground">Outstanding</p><p className="mt-1 font-bold text-financial">{formatLKR(viewing.balance)}</p></div></div><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Settlement status</p><p className="mt-1 text-xs text-muted-foreground">Calculated from valid allocations only.</p></div><StatusBadge status={viewing.status} /></div>{viewing.description && <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">{viewing.description}</p>}<div><h3 className="mb-3 text-sm font-semibold">Allocation history</h3>{viewingDirect.length + viewingCheques.length ? <div className="divide-y divide-border rounded-lg border border-border">{viewingDirect.map((allocation) => { const payment = data.payments.find((item) => item.id === allocation.paymentId); return <div key={allocation.id} className="flex items-center justify-between gap-3 p-3 text-sm"><div><p className="font-medium">{payment?.code}</p><p className="text-xs text-muted-foreground">{payment ? paymentMethodLabel(payment.method) : "Payment"} · Settled</p></div><span className="font-semibold text-financial">{formatLKR(allocation.amount)}</span></div>; })}{viewingCheques.map((allocation) => { const cheque = data.cheques.find((item) => item.id === allocation.chequeId); return <div key={allocation.id} className="flex items-center justify-between gap-3 p-3 text-sm"><div><p className="font-medium">{cheque?.code}</p><p className="text-xs text-muted-foreground">Cheque · {cheque?.status}</p></div><span className="font-semibold text-financial">{formatLKR(allocation.amount)}</span></div>; })}</div> : <p className="rounded-lg bg-muted p-4 text-center text-xs text-muted-foreground">No payments allocated to this invoice yet.</p>}</div></div>}
      </Modal>
    </>
  );
}
