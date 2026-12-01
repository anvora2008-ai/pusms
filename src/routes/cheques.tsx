import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Eye, Landmark, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { PaymentForm } from "@/components/forms/payment-form";
import { ConfirmDialog, EmptyState, Modal, PageHeader, SearchBox, TablePagination, inputClass } from "@/components/ui/composite";
import { Panel, StatusBadge } from "@/components/finance-ui";
import { deleteCheque, updateChequeStatus } from "@/lib/services";
import { formatDate, formatDateTime, formatLKR } from "@/lib/finance";
import type { Cheque, ChequeStatus } from "@/types";

export const Route = createFileRoute("/cheques")({
  head: () => ({ meta: [
    { title: "Cheques | AMi Purchasing" }, { name: "description", content: "Track pending, passed and returned cheques with automatic invoice settlement reversal." },
    { property: "og:title", content: "Cheque Lifecycle | AMi Purchasing" }, { property: "og:description", content: "Complete local cheque tracking and settlement history." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ChequesPage,
});

const PAGE_SIZE = 9;

function ChequesPage() {
  const { data } = useAppData();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [schedule, setSchedule] = useState("");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Cheque | null>(null);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Cheque | null>(null);
  const [statusAction, setStatusAction] = useState<{ cheque: Cheque; status: ChequeStatus } | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const paymentFor = (cheque: Cheque) => data.payments.find((payment) => payment.id === cheque.paymentId);
  const supplierName = (cheque: Cheque) => data.suppliers.find((supplier) => supplier.id === paymentFor(cheque)?.supplierId)?.name ?? "Unknown supplier";
  const rows = useMemo(() => data.cheques.filter((cheque) => `${cheque.code} ${cheque.number} ${cheque.chequeOf} ${cheque.description} ${supplierName(cheque)}`.toLowerCase().includes(search.toLowerCase()) && (!status || cheque.status === status) && (!schedule || (schedule === "upcoming" ? cheque.status === "Pending" && cheque.chequeDate > today : schedule === "overdue" ? cheque.status === "Pending" && cheque.chequeDate < today : cheque.chequeDate === today))).sort((a, b) => a.chequeDate.localeCompare(b.chequeDate)), [data.cheques, data.payments, data.suppliers, search, status, schedule, today]);
  useEffect(() => setPage(1), [search, status, schedule]);
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function changeStatus() {
    if (!statusAction) return;
    try { await updateChequeStatus(statusAction.cheque.id, statusAction.status); toast.success(`${statusAction.cheque.code} marked ${statusAction.status.toLowerCase()}. Invoice balances updated.`); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update cheque."); }
    setStatusAction(null);
  }
  async function confirmDelete() {
    if (!deleting) return;
    try { await deleteCheque(deleting.id); toast.success("Cheque deleted and invoice balances recalculated."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete cheque."); }
    setDeleting(null);
  }

  return (
    <>
      <PageHeader title="Cheque management" description="Monitor every cheque independently. Only passed cheques increase settled invoice balances." />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">{(["Pending", "Passed", "Returned"] as ChequeStatus[]).map((item) => { const matches = data.cheques.filter((cheque) => cheque.status === item); return <div key={item} className="flex items-center justify-between rounded-xl border border-border bg-card p-4 shadow-soft"><div><p className="text-xs text-muted-foreground">{item} cheques</p><p className="mt-1 text-xl font-bold">{matches.length}</p></div><div className="text-right"><StatusBadge status={item} /><p className="mt-2 text-xs font-semibold text-financial text-muted-foreground">{formatLKR(matches.reduce((sum, cheque) => sum + cheque.amount, 0))}</p></div></div>; })}</div>
      <Panel>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row"><SearchBox value={search} onChange={setSearch} placeholder="Search cheque, number or bank…" /><select className={`${inputClass} md:w-44`} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option>Pending</option><option>Passed</option><option>Returned</option></select><select className={`${inputClass} md:w-44`} value={schedule} onChange={(event) => setSchedule(event.target.value)}><option value="">All dates</option><option value="upcoming">Upcoming</option><option value="today">Due today</option><option value="overdue">Overdue pending</option></select></div>
        {visible.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Cheque</th><th className="px-3 py-3 font-medium">Supplier</th><th className="px-3 py-3 font-medium">Bank / party</th><th className="px-3 py-3 font-medium">Cheque date</th><th className="px-3 py-3 text-right font-medium">Amount</th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-border">{visible.map((cheque) => <tr key={cheque.id} className="hover:bg-muted/35"><td className="px-5 py-4"><p className="font-semibold">{cheque.code}</p><p className="mt-0.5 text-xs text-muted-foreground">{cheque.number || "No cheque number"} · {cheque.type}</p></td><td className="max-w-36 truncate px-3 py-4">{supplierName(cheque)}</td><td className="max-w-36 truncate px-3 py-4 text-muted-foreground">{cheque.chequeOf}</td><td className="px-3 py-4"><p className="text-xs">{formatDate(cheque.chequeDate)}</p>{cheque.status === "Pending" && cheque.chequeDate < today && <p className="mt-1 text-[11px] font-medium text-destructive">Overdue</p>}</td><td className="px-3 py-4 text-right font-bold text-financial">{formatLKR(cheque.amount)}</td><td className="px-3 py-4"><StatusBadge status={cheque.status} /></td><td className="px-5 py-4"><div className="flex justify-end gap-1">{cheque.status !== "Passed" && <button title="Mark passed" aria-label={`Pass ${cheque.code}`} onClick={() => setStatusAction({ cheque, status: "Passed" })} className="rounded-md p-2 text-success hover:bg-success/10"><CheckCircle2 className="h-4 w-4" /></button>}{cheque.status !== "Returned" && <button title="Mark returned" aria-label={`Return ${cheque.code}`} onClick={() => setStatusAction({ cheque, status: "Returned" })} className="rounded-md p-2 text-destructive hover:bg-destructive/10"><RotateCcw className="h-4 w-4" /></button>}<button aria-label={`View ${cheque.code}`} onClick={() => setViewing(cheque)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Eye className="h-4 w-4" /></button><button aria-label={`Edit ${cheque.code}`} onClick={() => setEditingPaymentId(cheque.paymentId)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${cheque.code}`} onClick={() => setDeleting(cheque)} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div><TablePagination page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} /></> : <EmptyState icon={<Landmark className="h-7 w-7" />} title={data.cheques.length ? "No cheques match these filters" : "No cheques recorded"} description={data.cheques.length ? "Choose another status or date filter." : "Add a cheque payment from the Payments page to begin tracking its lifecycle."} />}
      </Panel>
      <ConfirmDialog open={Boolean(statusAction)} onOpenChange={(open) => !open && setStatusAction(null)} title={`Mark ${statusAction?.cheque.code ?? "cheque"} as ${statusAction?.status.toLowerCase()}?`} description={statusAction?.status === "Passed" ? "Its invoice allocations will count as successfully settled. This status change is recorded in the audit history." : "Its allocations will immediately stop counting as settled, reopening the related invoice balances. This status change is recorded in the audit history."} confirmLabel={statusAction?.status === "Passed" ? "Pass cheque" : "Return cheque"} onConfirm={changeStatus} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title={`Delete ${deleting?.code ?? "cheque"}?`} description="This explicitly deletes the cheque and its allocations, recalculates invoices, and retains an activity log entry. If it is the only cheque, its empty payment batch is also removed." onConfirm={confirmDelete} />
      <PaymentForm open={Boolean(editingPaymentId)} onOpenChange={(open) => !open && setEditingPaymentId(null)} payment={data.payments.find((payment) => payment.id === editingPaymentId) ?? null} />
      <Modal open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)} title={viewing ? `${viewing.code} · Cheque details` : "Cheque details"} description={viewing ? `${supplierName(viewing)} · ${formatLKR(viewing.amount)}` : undefined}>
        {viewing && <div className="grid gap-5"><div className="grid grid-cols-2 gap-4 rounded-lg bg-muted p-4 text-sm"><div><p className="text-xs text-muted-foreground">Cheque number</p><p className="mt-1 font-semibold">{viewing.number || "—"}</p></div><div><p className="text-xs text-muted-foreground">Current status</p><div className="mt-1"><StatusBadge status={viewing.status} /></div></div><div><p className="text-xs text-muted-foreground">Cheque date</p><p className="mt-1 font-semibold">{formatDate(viewing.chequeDate)}</p></div><div><p className="text-xs text-muted-foreground">Date given</p><p className="mt-1 font-semibold">{formatDate(viewing.dateGiven)}</p></div><div><p className="text-xs text-muted-foreground">Type</p><p className="mt-1 font-semibold">{viewing.type}</p></div><div><p className="text-xs text-muted-foreground">Cheque of</p><p className="mt-1 font-semibold">{viewing.chequeOf}</p></div></div><div><h3 className="mb-2 text-sm font-semibold">Invoice allocations</h3><div className="divide-y divide-border rounded-lg border border-border">{data.chequeAllocations.filter((allocation) => allocation.chequeId === viewing.id).map((allocation) => <div key={allocation.id} className="flex justify-between p-3 text-sm"><span>{data.invoices.find((invoice) => invoice.id === allocation.invoiceId)?.code}</span><span className="font-semibold text-financial">{formatLKR(allocation.amount)}</span></div>)}</div></div><div><h3 className="mb-2 text-sm font-semibold">Status history</h3><div className="space-y-3">{data.chequeStatusHistory.filter((history) => history.chequeId === viewing.id).sort((a, b) => b.changedAt.localeCompare(a.changedAt)).map((history) => <div key={history.id} className="flex gap-3 text-sm"><div className="mt-1.5 h-2 w-2 rounded-full bg-primary" /><div><p className="font-medium">{history.fromStatus ? `${history.fromStatus} → ${history.toStatus}` : `Recorded as ${history.toStatus}`}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(history.changedAt)} · {history.note}</p></div></div>)}</div></div></div>}
      </Modal>
    </>
  );
}
