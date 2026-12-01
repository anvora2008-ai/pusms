import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Building2, CalendarClock, CircleDollarSign, FileBarChart, FilePlus2, FileText, Landmark, Plus, WalletCards } from "lucide-react";
import { useAppData } from "@/components/app-provider";
import { EmptyState, PageHeader } from "@/components/ui/composite";
import { Panel, StatCard, StatusBadge } from "@/components/finance-ui";
import { SupplierForm } from "@/components/forms/supplier-form";
import { InvoiceForm } from "@/components/forms/invoice-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { formatDate, formatDateTime, formatLKR, monthKey, monthLabel, successfulPaymentTotal, summarizeInvoices } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Dashboard | AMi Purchasing" },
    { name: "description", content: "AMi Technologies purchasing totals, payments, outstanding invoices and upcoming cheque overview." },
    { property: "og:title", content: "Financial Dashboard | AMi Purchasing" },
    { property: "og:description", content: "Monitor local purchasing, payments and cheque activity at a glance." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data, loading } = useAppData();
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const summaries = useMemo(() => summarizeInvoices(data), [data]);
  const today = new Date().toISOString().slice(0, 10);
  const purchasing = data.invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const payments = successfulPaymentTotal(data);
  const outstanding = summaries.reduce((sum, invoice) => sum + invoice.balance, 0);
  const upcomingCheques = data.cheques.filter((cheque) => cheque.status === "Pending" && cheque.chequeDate >= today).sort((a, b) => a.chequeDate.localeCompare(b.chequeDate));
  const upcomingTotal = upcomingCheques.reduce((sum, cheque) => sum + cheque.amount, 0);
  const recentInvoices = [...summaries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const recentPayments = [...data.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const recentActivity = [...data.chequeStatusHistory].sort((a, b) => b.changedAt.localeCompare(a.changedAt)).slice(0, 4);
  const supplierName = (id: string) => data.suppliers.find((supplier) => supplier.id === id)?.name ?? "Unknown supplier";

  const chartData = useMemo(() => {
    const months = new Set<string>();
    data.invoices.forEach((invoice) => months.add(monthKey(invoice.purchaseDate)));
    data.payments.forEach((payment) => months.add(monthKey(payment.paymentDate)));
    return [...months].sort().slice(-8).map((month) => ({
      month: monthLabel(month),
      Purchasing: data.invoices.filter((invoice) => monthKey(invoice.purchaseDate) === month).reduce((sum, invoice) => sum + invoice.amount, 0),
      Payments: data.payments.filter((payment) => payment.method !== "cheque" && monthKey(payment.paymentDate) === month).reduce((sum, payment) => sum + payment.amount, 0) + data.cheques.filter((cheque) => cheque.status === "Passed" && monthKey(cheque.chequeDate) === month).reduce((sum, cheque) => sum + cheque.amount, 0),
    }));
  }, [data]);

  if (loading) return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  return (
    <>
      <PageHeader title="Good day, here’s your financial position." description="Live totals calculated from your local invoices, payments and cleared cheques." actions={<button onClick={() => setPaymentOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"><Plus className="h-4 w-4" /> Record payment</button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total purchasing" value={formatLKR(purchasing)} note={`${data.invoices.length} recorded invoice${data.invoices.length === 1 ? "" : "s"}`} icon={<FileText className="h-5 w-5" />} />
        <StatCard title="Successful payments" value={formatLKR(payments)} note="Cash, transfers and passed cheques" icon={<CircleDollarSign className="h-5 w-5" />} tone="success" />
        <StatCard title="Outstanding invoices" value={formatLKR(outstanding)} note={`${summaries.filter((invoice) => invoice.balance > 0).length} invoices awaiting settlement`} icon={<WalletCards className="h-5 w-5" />} tone="warning" />
        <StatCard title="Upcoming cheques" value={formatLKR(upcomingTotal)} note={`${upcomingCheques.length} pending cheque${upcomingCheques.length === 1 ? "" : "s"} to monitor`} icon={<CalendarClock className="h-5 w-5" />} tone={upcomingCheques.length ? "warning" : "primary"} />
      </div>

      <div className="mt-5 flex flex-wrap gap-2 rounded-xl border border-border bg-card p-3 shadow-soft">
        <span className="flex items-center px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick actions</span>
        <button onClick={() => setSupplierOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><Building2 className="h-4 w-4 text-primary" /> Add supplier</button>
        <button onClick={() => setInvoiceOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><FilePlus2 className="h-4 w-4 text-primary" /> Add invoice</button>
        <Link to="/cheques" className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><Landmark className="h-4 w-4 text-primary" /> Upcoming cheques</Link>
        <Link to="/reports" className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><FileBarChart className="h-4 w-4 text-primary" /> Generate report</Link>
      </div>

      {!data.invoices.length && !data.payments.length ? <div className="mt-5"><Panel><EmptyState icon={<FileText className="h-7 w-7" />} title="Start with your first purchase invoice" description="Add a supplier, record an invoice, then allocate cash, bank transfers or cheques. Every total shown here will update automatically." action={<button onClick={() => setInvoiceOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Record first invoice</button>} /></Panel></div> : (
        <div className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
          <Panel title="Purchasing & payment movement" description="Monthly recorded value in LKR">
            <div className="h-72 p-4"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><Tooltip formatter={(value) => formatLKR(Number(value))} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" }} /><Area type="monotone" dataKey="Purchasing" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.09} strokeWidth={2} /><Area type="monotone" dataKey="Payments" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.08} strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
          </Panel>
          <Panel title="Cheque schedule" description="Pending cheques by cheque date" action={<Link to="/cheques" className="text-xs font-semibold text-primary hover:underline">View all</Link>}>
            {upcomingCheques.length ? <div className="divide-y divide-border">{upcomingCheques.slice(0, 4).map((cheque) => { const payment = data.payments.find((item) => item.id === cheque.paymentId); return <div key={cheque.id} className="flex items-center gap-3 px-5 py-4"><div className="grid h-9 w-9 place-items-center rounded-lg bg-warning/10 text-warning-foreground"><Landmark className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{cheque.code} · {supplierName(payment?.supplierId ?? "")}</p><p className="mt-0.5 text-xs text-muted-foreground">Due {formatDate(cheque.chequeDate)}</p></div><span className="text-sm font-bold text-financial">{formatLKR(cheque.amount)}</span></div>; })}</div> : <EmptyState title="No upcoming cheques" description="Pending cheque dates will appear here." />}
          </Panel>
        </div>
      )}

      {data.invoices.length > 0 && <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="Recent invoices" description="Latest purchasing records" action={<Link to="/invoices" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">View all <ArrowRight className="h-3 w-3" /></Link>}>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Invoice</th><th className="px-3 py-3 font-medium">Supplier</th><th className="px-3 py-3 text-right font-medium">Balance</th><th className="px-5 py-3 font-medium">Status</th></tr></thead><tbody className="divide-y divide-border">{recentInvoices.map((invoice) => <tr key={invoice.id}><td className="px-5 py-3"><p className="font-semibold">{invoice.code}</p><p className="text-xs text-muted-foreground">{formatDate(invoice.purchaseDate)}</p></td><td className="max-w-32 truncate px-3 py-3">{supplierName(invoice.supplierId)}</td><td className="px-3 py-3 text-right font-semibold text-financial">{formatLKR(invoice.balance)}</td><td className="px-5 py-3"><StatusBadge status={invoice.status} /></td></tr>)}</tbody></table></div>
        </Panel>
        <Panel title="Recent payments" description="Latest payment batches" action={<Link to="/payments" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">View all <ArrowRight className="h-3 w-3" /></Link>}>
          {recentPayments.length ? <div className="divide-y divide-border">{recentPayments.map((payment) => <div key={payment.id} className="flex items-center gap-3 px-5 py-3.5"><div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary"><CircleDollarSign className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{payment.code} · {supplierName(payment.supplierId)}</p><p className="text-xs capitalize text-muted-foreground">{payment.method === "bank" ? "Bank transfer" : payment.method} · {formatDate(payment.paymentDate)}</p></div><span className="text-sm font-bold text-financial">{formatLKR(payment.amount)}</span></div>)}</div> : <EmptyState title="No payments recorded" description="Record a payment to begin settling invoices." />}
        </Panel>
      </div>}

      {recentActivity.length > 0 && <div className="mt-5"><Panel title="Recent cheque activity" description="An auditable timeline of status changes"><div className="grid gap-0 px-5 py-2 sm:grid-cols-2 xl:grid-cols-4">{recentActivity.map((activity) => { const cheque = data.cheques.find((item) => item.id === activity.chequeId); return <div key={activity.id} className="border-b border-border py-3 last:border-0 sm:border-b-0"><p className="text-sm font-semibold">{cheque?.code ?? "Cheque"} · {activity.toStatus}</p><p className="mt-1 text-xs text-muted-foreground">{formatDateTime(activity.changedAt)}</p></div>; })}</div></Panel></div>}
      <SupplierForm open={supplierOpen} onOpenChange={setSupplierOpen} />
      <InvoiceForm open={invoiceOpen} onOpenChange={setInvoiceOpen} />
      <PaymentForm open={paymentOpen} onOpenChange={setPaymentOpen} />
    </>
  );
}
