import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleDollarSign, FileText, Plus, BarChart3 } from "lucide-react";
import { useAppData } from "@/components/app-provider";
import { InvoiceForm } from "@/components/forms/invoice-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/composite";
import { Panel, StatCard, StatusBadge } from "@/components/finance-ui";
import { emptyFilters, selectReportRecords, reportTotals } from "@/lib/report-data";
import { formatLKR, formatDate, paymentMethodLabel } from "@/lib/finance";
import { pageHead } from "@/lib/page-head";
export const Route=createFileRoute("/suppliers/$supplierId/")({head:()=>pageHead("Supplier Overview", "Independent PurMS supplier totals, recent invoices and payment activity."),component:Overview});
function Overview(){
 const {supplierId}=Route.useParams();const {data}=useAppData();const [invoiceOpen,setInvoiceOpen]=useState(false);const [paymentOpen,setPaymentOpen]=useState(false);
 const records=selectReportRecords(data,"combined",emptyFilters);const t=reportTotals(records);
 const stats=[['Total invoices',String(records.invoices.length)],['Total purchasing',formatLKR(t.purchasing)],['Total payments',formatLKR(t.recorded)],['Successfully paid',formatLKR(t.paid)],['Cash payments',formatLKR(t.cash)],['Bank transfers',formatLKR(t.bank)],['Cheque payments',formatLKR(t.cheques)],['Passed cheques',formatLKR(t.passed)],['Returned cheques',formatLKR(t.returned)],['Pending cheques',formatLKR(t.pending)],['Upcoming cheques',formatLKR(records.cheques.filter(c=>c.status==='Pending'&&c.chequeDate>=new Date().toISOString().slice(0,10)).reduce((s,c)=>s+c.amount,0))],['Outstanding balance',formatLKR(t.outstanding)]];
 return <><div className="mb-5 flex flex-wrap gap-2"><Button onClick={()=>setInvoiceOpen(true)}><Plus />Add invoice</Button><Button variant="outline" onClick={()=>setPaymentOpen(true)}><Plus />Add payment</Button><Button asChild variant="outline"><Link to="/suppliers/$supplierId/analytics" params={{supplierId}}><BarChart3 />View analytics</Link></Button></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([title,value])=><StatCard key={title} title={title??''} value={value??''} note="" icon={<CircleDollarSign className="h-5 w-5" />} />)}</div><div className="mt-6 grid gap-5 xl:grid-cols-2"><Panel title="Recent invoices">{records.invoices.length ? [...records.invoices].reverse().slice(0,5).map(i=><div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-4"><div><p className="font-semibold">{i.code}</p><p className="text-xs text-muted-foreground">{formatDate(i.purchaseDate)}</p></div><span className="text-financial font-semibold">{formatLKR(i.amount)}</span><StatusBadge status={i.status} /></div>):<EmptyState icon={<FileText />} title="No invoices" description="No purchasing recorded for this supplier." />}</Panel><Panel title="Recent payments">{records.payments.length ? [...records.payments].reverse().slice(0,5).map(p=><div key={p.id} className="flex justify-between gap-3 border-t border-border px-5 py-4"><div><p className="font-semibold">{p.code}</p><p className="text-xs text-muted-foreground">{paymentMethodLabel(p.method)} · {formatDate(p.paymentDate)}</p></div><span className="text-financial font-semibold">{formatLKR(p.amount)}</span></div>):<EmptyState title="No payments" description="No payments recorded for this supplier." />}</Panel></div><InvoiceForm open={invoiceOpen} onOpenChange={setInvoiceOpen} supplierId={supplierId} /><PaymentForm open={paymentOpen} onOpenChange={setPaymentOpen} supplierId={supplierId} /></>;
}
