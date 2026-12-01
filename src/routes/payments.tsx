import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleDollarSign, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { PaymentForm } from "@/components/forms/payment-form";
import { ConfirmDialog, EmptyState, Field, Modal, PageHeader, SearchBox, TablePagination, inputClass } from "@/components/ui/composite";
import { Panel, StatusBadge } from "@/components/finance-ui";
import { deletePayment } from "@/lib/services";
import { formatDate, formatLKR, paymentMethodLabel } from "@/lib/finance";
import type { Payment, PaymentMethod } from "@/types";

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [
    { title: "Payments | AMi Purchasing" }, { name: "description", content: "Record cash, bank transfer and multi-cheque payments with multi-invoice allocations." },
    { property: "og:title", content: "Payment Management | AMi Purchasing" }, { property: "og:description", content: "Flexible local payment allocation with complete financial traceability." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: PaymentsPage,
});

const PAGE_SIZE = 9;

function PaymentsPage() {
  const { data } = useAppData();
  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [viewing, setViewing] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState<Payment | null>(null);
  const supplierName = (id: string) => data.suppliers.find((supplier) => supplier.id === id)?.name ?? "Unknown supplier";
  const rows = useMemo(() => data.payments.filter((payment) => `${payment.code} ${payment.reference} ${payment.description} ${payment.location} ${supplierName(payment.supplierId)}`.toLowerCase().includes(search.toLowerCase()) && (!supplierId || payment.supplierId === supplierId) && (!method || payment.method === method) && (!from || payment.paymentDate >= from) && (!to || payment.paymentDate <= to)).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt)), [data.payments, data.suppliers, search, supplierId, method, from, to]);
  useEffect(() => setPage(1), [search, supplierId, method, from, to]);
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const clearFilters = () => { setSearch(""); setSupplierId(""); setMethod(""); setFrom(""); setTo(""); };

  async function confirmDelete() {
    if (!deleting) return;
    try { await deletePayment(deleting.id); toast.success("Payment deleted and affected invoice balances restored."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete payment."); }
    setDeleting(null);
  }
  const directAllocations = viewing ? data.paymentAllocations.filter((allocation) => allocation.paymentId === viewing.id) : [];
  const paymentCheques = viewing ? data.cheques.filter((cheque) => cheque.paymentId === viewing.id) : [];
  const invoiceCode = (id: string) => data.invoices.find((invoice) => invoice.id === id)?.code ?? "Invoice";

  return (
    <>
      <PageHeader title="Payments" description="Record cash, transfers and cheque batches with precise invoice-level allocation." actions={<button onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Record payment</button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">{(["cash", "bank", "cheque"] as PaymentMethod[]).map((item) => { const amount = item === "cheque" ? data.cheques.reduce((sum, cheque) => sum + cheque.amount, 0) : data.payments.filter((payment) => payment.method === item).reduce((sum, payment) => sum + payment.amount, 0); return <div key={item} className="rounded-xl border border-border bg-card p-4 shadow-soft"><p className="text-xs text-muted-foreground">{paymentMethodLabel(item)} recorded</p><p className="mt-2 text-xl font-bold text-financial">{formatLKR(amount)}</p><p className="mt-1 text-xs text-muted-foreground">{item === "cheque" ? `${data.cheques.length} individual cheques` : `${data.payments.filter((payment) => payment.method === item).length} payments`}</p></div>; })}</div>
      <Panel>
        <div className="grid gap-3 border-b border-border p-4 xl:grid-cols-[1fr_180px_160px_145px_145px_auto]"><SearchBox value={search} onChange={setSearch} placeholder="Search payments…" /><select className={inputClass} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">All suppliers</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select><select className={inputClass} value={method} onChange={(event) => setMethod(event.target.value)}><option value="">All methods</option><option value="cash">Cash</option><option value="bank">Bank Transfer</option><option value="cheque">Cheque</option></select><Field label="From"><input type="date" className={inputClass} value={from} onChange={(event) => setFrom(event.target.value)} /></Field><Field label="To"><input type="date" className={inputClass} value={to} onChange={(event) => setTo(event.target.value)} /></Field><button onClick={clearFilters} className="self-end rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted">Clear</button></div>
        {visible.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Payment</th><th className="px-3 py-3 font-medium">Supplier</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 font-medium">Method</th><th className="px-3 py-3 font-medium">Allocation</th><th className="px-3 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-border">{visible.map((payment) => { const direct = data.paymentAllocations.filter((allocation) => allocation.paymentId === payment.id).reduce((sum, allocation) => sum + allocation.amount, 0); const chequeIds = new Set(data.cheques.filter((cheque) => cheque.paymentId === payment.id).map((cheque) => cheque.id)); const allocated = direct + data.chequeAllocations.filter((allocation) => chequeIds.has(allocation.chequeId)).reduce((sum, allocation) => sum + allocation.amount, 0); return <tr key={payment.id} className="hover:bg-muted/35"><td className="px-5 py-4"><p className="font-semibold">{payment.code}</p><p className="mt-0.5 text-xs text-muted-foreground">{payment.reference || "No reference"}</p></td><td className="max-w-40 truncate px-3 py-4">{supplierName(payment.supplierId)}</td><td className="px-3 py-4 text-xs text-muted-foreground">{formatDate(payment.paymentDate)}</td><td className="px-3 py-4"><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{paymentMethodLabel(payment.method)}</span></td><td className="px-3 py-4"><p className="text-xs font-medium">{formatLKR(allocated)}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{payment.amount - allocated > 0 ? `${formatLKR(payment.amount - allocated)} unallocated` : "Fully allocated"}</p></td><td className="px-3 py-4 text-right font-bold text-financial">{formatLKR(payment.amount)}</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button aria-label={`View ${payment.code}`} onClick={() => setViewing(payment)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Eye className="h-4 w-4" /></button><button aria-label={`Edit ${payment.code}`} onClick={() => { setEditing(payment); setFormOpen(true); }} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${payment.code}`} onClick={() => setDeleting(payment)} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td></tr>; })}</tbody></table></div><TablePagination page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} /></> : <EmptyState icon={<CircleDollarSign className="h-7 w-7" />} title={data.payments.length ? "No payments match these filters" : "No payments recorded"} description={data.payments.length ? "Clear or adjust the filters to see more payments." : "Record cash, a bank transfer or one or more cheques to settle outstanding invoices."} action={<button onClick={() => data.payments.length ? clearFilters() : setFormOpen(true)} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{data.payments.length ? "Clear filters" : "Record payment"}</button>} />}
      </Panel>
      <PaymentForm open={formOpen} onOpenChange={setFormOpen} payment={editing} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title={`Delete ${deleting?.code ?? "payment"}?`} description="This explicitly removes the payment, its cheque records and allocations. All affected invoice balances will be restored and an audit entry retained." onConfirm={confirmDelete} />
      <Modal open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)} title={viewing ? `${viewing.code} · Payment details` : "Payment details"} description={viewing ? `${supplierName(viewing.supplierId)} · ${formatDate(viewing.paymentDate)}` : undefined} wide>
        {viewing && <div className="grid gap-5"><div className="grid grid-cols-2 gap-4 rounded-lg bg-muted p-4"><div><p className="text-xs text-muted-foreground">Payment method</p><p className="mt-1 font-semibold">{paymentMethodLabel(viewing.method)}</p></div><div><p className="text-xs text-muted-foreground">Total amount</p><p className="mt-1 font-bold text-financial">{formatLKR(viewing.amount)}</p></div></div>{(viewing.description || viewing.reference || viewing.location) && <div className="grid gap-2 text-sm"><p><span className="text-muted-foreground">Reference:</span> {viewing.reference || "—"}</p><p><span className="text-muted-foreground">Location:</span> {viewing.location || "—"}</p><p><span className="text-muted-foreground">Description:</span> {viewing.description || "—"}</p></div>}{viewing.method === "cheque" ? <div><h3 className="mb-3 text-sm font-semibold">Cheques in this payment</h3><div className="grid gap-3">{paymentCheques.map((cheque) => <div key={cheque.id} className="rounded-lg border border-border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{cheque.code} {cheque.number && <span className="font-normal text-muted-foreground">· #{cheque.number}</span>}</p><p className="mt-1 text-xs text-muted-foreground">{cheque.chequeOf} · Due {formatDate(cheque.chequeDate)}</p></div><div className="flex items-center gap-3"><span className="font-bold text-financial">{formatLKR(cheque.amount)}</span><StatusBadge status={cheque.status} /></div></div><div className="mt-3 flex flex-wrap gap-2">{data.chequeAllocations.filter((allocation) => allocation.chequeId === cheque.id).map((allocation) => <span key={allocation.id} className="rounded-md bg-muted px-2.5 py-1.5 text-xs">{invoiceCode(allocation.invoiceId)} · {formatLKR(allocation.amount)}</span>)}</div></div>)}</div></div> : <div><h3 className="mb-3 text-sm font-semibold">Invoice allocations</h3>{directAllocations.length ? <div className="divide-y divide-border rounded-lg border border-border">{directAllocations.map((allocation) => <div key={allocation.id} className="flex justify-between p-3 text-sm"><span>{invoiceCode(allocation.invoiceId)}</span><span className="font-semibold text-financial">{formatLKR(allocation.amount)}</span></div>)}</div> : <p className="rounded-lg bg-muted p-4 text-center text-xs text-muted-foreground">This payment is fully unallocated.</p>}</div>}</div>}
      </Modal>
    </>
  );
}
