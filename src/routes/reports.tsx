import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, FileBarChart, FileCheck2, FileClock, FileText, Landmark, Printer, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { EmptyState, Field, PageHeader, inputClass } from "@/components/ui/composite";
import { Panel, StatusBadge } from "@/components/finance-ui";
import { downloadReport, printReport, reportTitles, selectReportCheques, selectReportInvoices, selectReportPayments, type ReportFilters, type ReportType } from "@/lib/reports";
import { formatDate, formatLKR } from "@/lib/finance";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [
    { title: "Reports | AMi Purchasing" }, { name: "description", content: "Download and print filtered A4 invoice, payment, cheque and outstanding balance reports." },
    { property: "og:title", content: "Financial Report Centre | AMi Purchasing" }, { property: "og:description", content: "Professional local PDF reports with complete filtered records and totals." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ReportsPage,
});

const reportTypes: { type: ReportType; description: string; icon: typeof FileText }[] = [
  { type: "invoices", description: "All invoice balances", icon: FileText },
  { type: "payments", description: "Every payment batch", icon: ReceiptText },
  { type: "cheques", description: "Individual cheque records", icon: Landmark },
  { type: "cash", description: "Cash payment history", icon: ReceiptText },
  { type: "bank", description: "Bank transfer history", icon: Landmark },
  { type: "combined", description: "Invoices and payments", icon: FileBarChart },
  { type: "outstanding", description: "Open invoice balances", icon: FileClock },
  { type: "upcoming", description: "Future pending cheques", icon: FileClock },
  { type: "passed", description: "Cleared cheque history", icon: FileCheck2 },
  { type: "returned", description: "Returned cheque history", icon: FileCheck2 },
];

const emptyFilters: ReportFilters = { from: "", to: "", supplierId: "", method: "", invoiceStatus: "", chequeStatus: "" };

function ReportsPage() {
  const { data } = useAppData();
  const [type, setType] = useState<ReportType>("invoices");
  const [filters, setFilters] = useState<ReportFilters>(emptyFilters);
  const [busy, setBusy] = useState(false);
  const invoices = useMemo(() => selectReportInvoices(data, type, filters), [data, type, filters]);
  const payments = useMemo(() => selectReportPayments(data, type, filters), [data, type, filters]);
  const cheques = useMemo(() => selectReportCheques(data, type, filters), [data, type, filters]);
  const isCheque = ["cheques", "upcoming", "passed", "returned"].includes(type);
  const isPayment = ["payments", "cash", "bank"].includes(type);
  const recordCount = type === "combined" ? invoices.length + payments.length : isCheque ? cheques.length : isPayment ? payments.length : invoices.length;

  function update<K extends keyof ReportFilters>(key: K, value: ReportFilters[K]) { setFilters((current) => ({ ...current, [key]: value })); }
  async function run(action: "download" | "print") {
    setBusy(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 30));
      if (action === "download") { downloadReport(data, type, filters); toast.success("PDF report downloaded with all matching records."); }
      else { printReport(data, type, filters); toast.success("Print preview opened."); }
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to generate report."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Report centre" description="Build professional A4 reports from every record matching your filters — not just the visible page." actions={<><button disabled={busy} onClick={() => void run("print")} className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"><Printer className="h-4 w-4" /> Print</button><button disabled={busy} onClick={() => void run("download")} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Download className="h-4 w-4" /> Download PDF</button></>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Panel title="Choose a report" description="Select the financial view you need">
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">{reportTypes.map((item) => <button key={item.type} onClick={() => setType(item.type)} className={`rounded-lg border p-4 text-left transition ${type === item.type ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"}`}><item.icon className={`h-5 w-5 ${type === item.type ? "text-primary" : "text-muted-foreground"}`} /><p className="mt-3 text-sm font-semibold">{reportTitles[item.type].replace(" Report", "")}</p><p className="mt-1 text-xs text-muted-foreground">{item.description}</p></button>)}</div>
        </Panel>
        <Panel title="Report filters" description="Optional filters apply to relevant records">
          <div className="grid gap-4 p-4"><div className="grid grid-cols-2 gap-3"><Field label="From date"><input type="date" className={inputClass} value={filters.from} max={filters.to || undefined} onChange={(event) => update("from", event.target.value)} /></Field><Field label="To date"><input type="date" className={inputClass} value={filters.to} min={filters.from || undefined} onChange={(event) => update("to", event.target.value)} /></Field></div><Field label="Supplier"><select className={inputClass} value={filters.supplierId} onChange={(event) => update("supplierId", event.target.value)}><option value="">All suppliers</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field><Field label="Payment method"><select className={inputClass} value={filters.method} onChange={(event) => update("method", event.target.value)}><option value="">All methods</option><option value="cash">Cash</option><option value="bank">Bank Transfer</option><option value="cheque">Cheque</option></select></Field><div className="grid grid-cols-2 gap-3"><Field label="Invoice status"><select className={inputClass} value={filters.invoiceStatus} onChange={(event) => update("invoiceStatus", event.target.value)}><option value="">All statuses</option><option>Pending</option><option>Partial</option><option>Achieved</option></select></Field><Field label="Cheque status"><select className={inputClass} value={filters.chequeStatus} onChange={(event) => update("chequeStatus", event.target.value)}><option value="">All statuses</option><option>Pending</option><option>Passed</option><option>Returned</option></select></Field></div><button onClick={() => setFilters(emptyFilters)} className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted">Reset all filters</button></div>
        </Panel>
      </div>
      <div className="mt-5"><Panel title={reportTitles[type]} description={`${recordCount} matching record${recordCount === 1 ? "" : "s"} · ${filters.from || "Beginning"} to ${filters.to || "today"}`} action={<span className="rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">Ready to export</span>}>
        {recordCount ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Record</th><th className="px-3 py-3 font-medium">Supplier</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 font-medium">Status / detail</th></tr></thead><tbody className="divide-y divide-border">{(isCheque ? cheques : isPayment ? payments : invoices).slice(0, 10).map((record) => {
          if ("chequeDate" in record) { const payment = data.payments.find((item) => item.id === record.paymentId); return <tr key={record.id}><td className="px-5 py-3 font-semibold">{record.code}</td><td className="px-3 py-3">{data.suppliers.find((supplier) => supplier.id === payment?.supplierId)?.name}</td><td className="px-3 py-3 text-xs text-muted-foreground">{formatDate(record.chequeDate)}</td><td className="px-3 py-3 text-right font-semibold text-financial">{formatLKR(record.amount)}</td><td className="px-5 py-3"><StatusBadge status={record.status} /></td></tr>;
          }
          if ("paymentDate" in record) return <tr key={record.id}><td className="px-5 py-3 font-semibold">{record.code}</td><td className="px-3 py-3">{data.suppliers.find((supplier) => supplier.id === record.supplierId)?.name}</td><td className="px-3 py-3 text-xs text-muted-foreground">{formatDate(record.paymentDate)}</td><td className="px-3 py-3 text-right font-semibold text-financial">{formatLKR(record.amount)}</td><td className="px-5 py-3 capitalize">{record.method}</td></tr>;
          return <tr key={record.id}><td className="px-5 py-3 font-semibold">{record.code}</td><td className="px-3 py-3">{data.suppliers.find((supplier) => supplier.id === record.supplierId)?.name}</td><td className="px-3 py-3 text-xs text-muted-foreground">{formatDate(record.purchaseDate)}</td><td className="px-3 py-3 text-right font-semibold text-financial">{formatLKR(record.amount)}</td><td className="px-5 py-3"><StatusBadge status={record.status} /></td></tr>;
        })}</tbody></table>{recordCount > 10 && <p className="border-t border-border px-5 py-3 text-center text-xs text-muted-foreground">Previewing 10 records. The PDF includes all {recordCount} matching records.</p>}</div> : <EmptyState icon={<FileBarChart className="h-7 w-7" />} title="No records match" description="Adjust the report type or filters. You can still export an empty report with its filter details." />}
      </Panel></div>
    </>
  );
}
