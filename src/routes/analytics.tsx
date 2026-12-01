import { useMemo, useRef, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Banknote, BarChart3, CalendarClock, CheckCircle2, CircleDollarSign, Download, FileText, Landmark, RotateCcw, WalletCards } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { DateRangeFilter } from "@/components/date-range-filter";
import { EmptyState, PageHeader } from "@/components/ui/composite";
import { Panel, StatCard } from "@/components/finance-ui";
import { rangeForPreset, type DatePreset } from "@/lib/date-range";
import { exportElementAsPng } from "@/lib/export-image";
import { formatDate, formatLKR, inDateRange, monthKey, monthLabel, summarizeInvoices } from "@/lib/finance";
import type { DateRange } from "@/types";

export const Route = createFileRoute("/analytics")({
  head: () => ({ meta: [
    { title: "Analytics | AMi Purchasing" }, { name: "description", content: "Date-filtered purchasing, payment, supplier and cheque analytics for AMi Technologies." },
    { property: "og:title", content: "Financial Analytics | AMi Purchasing" }, { property: "og:description", content: "Local financial trends and exportable analytical charts." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AnalyticsPage,
});

const tooltipStyle = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" };
const money = (value: unknown) => formatLKR(Number(value));

function ChartPanel({ title, description, children, filename }: { title: string; description: string; children: ReactNode; filename: string }) {
  const ref = useRef<HTMLDivElement>(null);
  async function exportChart() {
    if (!ref.current) return;
    try { await exportElementAsPng(ref.current, filename); toast.success("Chart image downloaded."); }
    catch { toast.error("Unable to export this chart."); }
  }
  return <div ref={ref}><Panel title={title} description={description} action={<button onClick={exportChart} aria-label={`Download ${title}`} className="rounded-md border border-border p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Download className="h-4 w-4" /></button>}><div className="h-72 p-4">{children}</div></Panel></div>;
}

function AnalyticsPage() {
  const { data } = useAppData();
  const [preset, setPreset] = useState<DatePreset>("all");
  const [custom, setCustom] = useState<DateRange>({ from: "", to: "" });
  const range = rangeForPreset(preset, custom);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const invoices = data.invoices.filter((invoice) => inDateRange(invoice.purchaseDate, range));
  const payments = data.payments.filter((payment) => inDateRange(payment.paymentDate, range));
  const cheques = data.cheques.filter((cheque) => inDateRange(cheque.chequeDate, range));
  const summaries = useMemo(() => summarizeInvoices(data).filter((invoice) => invoices.some((item) => item.id === invoice.id)), [data, invoices]);
  const cash = payments.filter((payment) => payment.method === "cash").reduce((sum, payment) => sum + payment.amount, 0);
  const bank = payments.filter((payment) => payment.method === "bank").reduce((sum, payment) => sum + payment.amount, 0);
  const passed = cheques.filter((cheque) => cheque.status === "Passed").reduce((sum, cheque) => sum + cheque.amount, 0);
  const returned = cheques.filter((cheque) => cheque.status === "Returned").reduce((sum, cheque) => sum + cheque.amount, 0);
  const pending = cheques.filter((cheque) => cheque.status === "Pending").reduce((sum, cheque) => sum + cheque.amount, 0);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = cheques.filter((cheque) => cheque.status === "Pending" && cheque.chequeDate > today);
  const upcomingTotal = upcoming.reduce((sum, cheque) => sum + cheque.amount, 0);
  const totalPayments = cash + bank + passed;
  const purchasing = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const outstanding = summaries.reduce((sum, invoice) => sum + invoice.balance, 0);
  const supplierName = (id: string) => data.suppliers.find((supplier) => supplier.id === id)?.name ?? "Unknown";

  const monthly = useMemo(() => {
    const keys = new Set([...invoices.map((invoice) => monthKey(invoice.purchaseDate)), ...payments.map((payment) => monthKey(payment.paymentDate)), ...cheques.map((cheque) => monthKey(cheque.chequeDate))]);
    return [...keys].sort().map((key) => ({
      name: monthLabel(key),
      Purchasing: invoices.filter((invoice) => monthKey(invoice.purchaseDate) === key).reduce((sum, invoice) => sum + invoice.amount, 0),
      Payments: payments.filter((payment) => payment.method !== "cheque" && monthKey(payment.paymentDate) === key).reduce((sum, payment) => sum + payment.amount, 0) + cheques.filter((cheque) => cheque.status === "Passed" && monthKey(cheque.chequeDate) === key).reduce((sum, cheque) => sum + cheque.amount, 0),
    }));
  }, [invoices, payments, cheques]);
  const modes = [{ name: "Cash", value: cash }, { name: "Bank Transfer", value: bank }, { name: "Passed Cheques", value: passed }].filter((item) => item.value > 0);
  const chequeComparison = [{ name: "Passed", value: passed }, { name: "Returned", value: returned }, { name: "Pending", value: pending }];
  const supplierPurchasing = data.suppliers.map((supplier) => ({ name: supplier.name, total: invoices.filter((invoice) => invoice.supplierId === supplier.id).reduce((sum, invoice) => sum + invoice.amount, 0) })).filter((item) => item.total > 0).sort((a, b) => b.total - a.total).slice(0, 7);
  const supplierPayments = data.suppliers.map((supplier) => {
    const direct = payments.filter((payment) => payment.supplierId === supplier.id && payment.method !== "cheque").reduce((sum, payment) => sum + payment.amount, 0);
    const paymentIds = new Set(payments.filter((payment) => payment.supplierId === supplier.id).map((payment) => payment.id));
    const cleared = cheques.filter((cheque) => cheque.status === "Passed" && paymentIds.has(cheque.paymentId)).reduce((sum, cheque) => sum + cheque.amount, 0);
    return { name: supplier.name, total: direct + cleared };
  }).filter((item) => item.total > 0).sort((a, b) => b.total - a.total).slice(0, 7);
  const supplierOutstanding = data.suppliers.map((supplier) => ({ name: supplier.name, total: summaries.filter((invoice) => invoice.supplierId === supplier.id).reduce((sum, invoice) => sum + invoice.balance, 0) })).filter((item) => item.total > 0).sort((a, b) => b.total - a.total).slice(0, 7);
  const noData = !invoices.length && !payments.length && !cheques.length;

  async function exportDashboard() {
    if (!dashboardRef.current) return;
    try { await exportElementAsPng(dashboardRef.current, `AMi-analytics-${new Date().toISOString().slice(0, 10)}.png`); toast.success("Analytics image downloaded."); }
    catch { toast.error("Unable to export the analytics dashboard."); }
  }

  return (
    <>
      <PageHeader title="Financial analytics" description="Payment performance, purchasing trends and cheque exposure — calculated without double-counting." actions={<button onClick={exportDashboard} className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-muted"><Download className="h-4 w-4" /> Export PNG</button>} />
      <DateRangeFilter preset={preset} onPresetChange={setPreset} range={custom} onRangeChange={setCustom} />
      <div ref={dashboardRef} className="bg-background">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Total successful payments" value={formatLKR(totalPayments)} note="Cash + transfers + passed cheques" icon={<CircleDollarSign className="h-5 w-5" />} tone="success" />
          <StatCard title="Total recorded cheques" value={formatLKR(passed + returned + pending)} note={`${cheques.length} cheques across all statuses`} icon={<Landmark className="h-5 w-5" />} />
          <StatCard title="Bank transfers" value={formatLKR(bank)} note="Completed bank payments" icon={<Landmark className="h-5 w-5" />} />
          <StatCard title="Cash payments" value={formatLKR(cash)} note="Immediately settled payments" icon={<Banknote className="h-5 w-5" />} />
          <StatCard title="Passed cheques" value={formatLKR(passed)} note="Included in successful payments" icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
          <StatCard title="Returned cheques" value={formatLKR(returned)} note="Excluded; settlements reversed" icon={<RotateCcw className="h-5 w-5" />} tone="destructive" />
          <StatCard title="Upcoming cheques" value={formatLKR(upcomingTotal)} note={`${upcoming.length} future-dated pending cheques`} icon={<CalendarClock className="h-5 w-5" />} tone="warning" />
          <StatCard title="Outstanding invoices" value={formatLKR(outstanding)} note={`${summaries.filter((invoice) => invoice.balance > 0).length} open invoices in range`} icon={<WalletCards className="h-5 w-5" />} tone="warning" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground sm:grid-cols-4"><span><strong className="block text-lg text-foreground">{formatLKR(purchasing)}</strong>Total purchasing</span><span><strong className="block text-lg text-foreground">{invoices.length}</strong>Invoice count</span><span><strong className="block text-lg text-foreground">{payments.length}</strong>Payment batches</span><span><strong className="block text-lg text-foreground">{formatLKR(summaries.filter((invoice) => invoice.status === "Achieved").reduce((sum, invoice) => sum + invoice.amount, 0))}</strong>Achieved invoice value</span></div>
        {noData ? <div className="mt-5"><Panel><EmptyState icon={<BarChart3 className="h-7 w-7" />} title="No activity in this period" description="Choose a wider date range or record invoices and payments to populate analytics." /></Panel></div> : <>
          <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <ChartPanel title="Monthly purchasing vs successful payments" description="Invoice dates compared with completed payment dates" filename="AMi-monthly-analysis.png">{monthly.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><Tooltip formatter={money} contentStyle={tooltipStyle} /><Legend /><Bar dataKey="Purchasing" fill="var(--chart-1)" radius={[4, 4, 0, 0]} /><Bar dataKey="Payments" fill="var(--chart-2)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer> : <EmptyState title="No monthly data" description="No dated activity falls in this range." />}</ChartPanel>
            <ChartPanel title="Successful payment mix" description="Only passed cheques are included" filename="AMi-payment-modes.png">{modes.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={modes} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>{modes.map((item, index) => <Cell key={item.name} fill={`var(--chart-${index + 1})`} />)}</Pie><Tooltip formatter={money} contentStyle={tooltipStyle} /><Legend /></PieChart></ResponsiveContainer> : <EmptyState title="No completed payments" description="Cash, transfers and passed cheques appear here." />}</ChartPanel>
          </div>
          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <ChartPanel title="Cheque status comparison" description="Recorded amounts by current cheque status" filename="AMi-cheque-status.png"><ResponsiveContainer width="100%" height="100%"><BarChart data={chequeComparison}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><Tooltip formatter={money} contentStyle={tooltipStyle} /><Bar dataKey="value" name="Amount" radius={[4, 4, 0, 0]}>{chequeComparison.map((item, index) => <Cell key={item.name} fill={index === 0 ? "var(--chart-5)" : index === 1 ? "var(--chart-4)" : "var(--chart-3)"} />)}</Bar></BarChart></ResponsiveContainer></ChartPanel>
            <ChartPanel title="Supplier-wise purchasing" description="Top suppliers by filtered invoice value" filename="AMi-supplier-purchasing.png">{supplierPurchasing.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={supplierPurchasing} layout="vertical" margin={{ left: 30 }}><CartesianGrid stroke="var(--border)" horizontal={false} /><XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><YAxis type="category" dataKey="name" width={100} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip formatter={money} contentStyle={tooltipStyle} /><Bar dataKey="total" name="Purchasing" fill="var(--chart-1)" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer> : <EmptyState title="No purchasing data" description="Supplier purchasing totals appear here." />}</ChartPanel>
            <ChartPanel title="Supplier-wise successful payments" description="Completed direct payments and passed cheques" filename="AMi-supplier-payments.png">{supplierPayments.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={supplierPayments}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><Tooltip formatter={money} contentStyle={tooltipStyle} /><Bar dataKey="total" name="Payments" fill="var(--chart-2)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer> : <EmptyState title="No payment data" description="Successful supplier payments appear here." />}</ChartPanel>
            <ChartPanel title="Outstanding invoice analysis" description="Current balances for invoices in this period" filename="AMi-outstanding.png">{supplierOutstanding.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={supplierOutstanding}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Number(value) / 1000}k`} /><Tooltip formatter={money} contentStyle={tooltipStyle} /><Bar dataKey="total" name="Outstanding" fill="var(--chart-3)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer> : <EmptyState title="No outstanding balances" description="Invoices in this period are fully settled." />}</ChartPanel>
          </div>
          <div className="mt-5"><Panel title="Upcoming cheque schedule" description="Future-dated pending cheques in the selected period"><div className="divide-y divide-border">{upcoming.length ? upcoming.sort((a, b) => a.chequeDate.localeCompare(b.chequeDate)).map((cheque) => { const payment = data.payments.find((item) => item.id === cheque.paymentId); return <div key={cheque.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><div><p className="font-semibold">{cheque.code} · {supplierName(payment?.supplierId ?? "")}</p><p className="mt-1 text-xs text-muted-foreground">{cheque.chequeOf} · {formatDate(cheque.chequeDate)}</p></div><span className="font-bold text-financial">{formatLKR(cheque.amount)}</span></div>; }) : <EmptyState icon={<FileText className="h-6 w-6" />} title="No upcoming cheques" description="No future pending cheque dates fall in this period." />}</div></Panel></div>
        </>}
      </div>
    </>
  );
}
