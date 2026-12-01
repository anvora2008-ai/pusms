import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Building2, CircleDollarSign, FilePlus2, FileText, Pencil, Phone, WalletCards } from "lucide-react";
import { useAppData } from "@/components/app-provider";
import { SupplierForm } from "@/components/forms/supplier-form";
import { InvoiceForm } from "@/components/forms/invoice-form";
import { PaymentForm } from "@/components/forms/payment-form";
import { EmptyState, PageHeader } from "@/components/ui/composite";
import { Panel, StatCard, StatusBadge } from "@/components/finance-ui";
import { formatDate, formatLKR, paymentMethodLabel, summarizeInvoices } from "@/lib/finance";

export const Route = createFileRoute("/suppliers/$supplierId")({
  head: () => ({ meta: [
    { title: "Supplier Profile | AMi Purchasing" }, { name: "description", content: "Supplier invoice, payment and outstanding balance history." },
    { property: "og:title", content: "Supplier Financial Profile | AMi Purchasing" }, { property: "og:description", content: "Trace every supplier invoice and payment in one local profile." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: SupplierProfilePage,
});

function SupplierProfilePage() {
  const { supplierId } = Route.useParams();
  const { data } = useAppData();
  const [editOpen, setEditOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const supplier = data.suppliers.find((item) => item.id === supplierId);
  const invoices = useMemo(() => summarizeInvoices(data).filter((invoice) => invoice.supplierId === supplierId).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)), [data, supplierId]);
  const payments = data.payments.filter((payment) => payment.supplierId === supplierId).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  if (!supplier) return <EmptyState icon={<Building2 className="h-7 w-7" />} title="Supplier not found" description="This supplier may have been removed." action={<Link to="/suppliers" className="text-sm font-semibold text-primary">Back to suppliers</Link>} />;
  const purchasing = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const paid = invoices.reduce((sum, invoice) => sum + invoice.paid, 0);
  const balance = invoices.reduce((sum, invoice) => sum + invoice.balance, 0);

  return (
    <>
      <Link to="/suppliers" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to suppliers</Link>
      <PageHeader title={supplier.name} description={`${supplier.code} · Supplier since ${formatDate(supplier.createdAt.slice(0, 10))}`} actions={<><button onClick={() => setEditOpen(true)} className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold"><Pencil className="h-4 w-4" /> Edit profile</button><button onClick={() => setPaymentOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><CircleDollarSign className="h-4 w-4" /> Add payment</button></>} />
      <div className="mb-5 grid gap-4 rounded-xl border border-border bg-card p-5 shadow-soft md:grid-cols-[1fr_auto]"><div><h2 className="text-sm font-semibold">Supplier information</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{supplier.description || "No supplier description recorded."}</p></div><div className="flex items-center gap-2 text-sm text-muted-foreground"><Phone className="h-4 w-4 text-primary" />{supplier.phone || "No phone number"}</div></div>
      <div className="grid gap-4 sm:grid-cols-3"><StatCard title="Total purchasing" value={formatLKR(purchasing)} note={`${invoices.length} invoices`} icon={<FileText className="h-5 w-5" />} /><StatCard title="Successfully allocated" value={formatLKR(paid)} note="Cash, transfers and passed cheques" icon={<CircleDollarSign className="h-5 w-5" />} tone="success" /><StatCard title="Outstanding balance" value={formatLKR(balance)} note={`${invoices.filter((invoice) => invoice.balance > 0).length} open invoices`} icon={<WalletCards className="h-5 w-5" />} tone="warning" /></div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="Invoice history" description="All purchases from this supplier" action={<button onClick={() => setInvoiceOpen(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><FilePlus2 className="h-4 w-4" /> Add invoice</button>}>
          {invoices.length ? <div className="divide-y divide-border">{invoices.map((invoice) => <div key={invoice.id} className="px-5 py-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{invoice.code} {invoice.invoiceNumber && <span className="font-normal text-muted-foreground">· {invoice.invoiceNumber}</span>}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(invoice.purchaseDate)}</p></div><StatusBadge status={invoice.status} /></div><div className="mt-3 grid grid-cols-3 gap-2 text-xs"><div><span className="text-muted-foreground">Amount</span><p className="mt-1 font-semibold text-financial">{formatLKR(invoice.amount)}</p></div><div><span className="text-muted-foreground">Paid</span><p className="mt-1 font-semibold text-financial text-success">{formatLKR(invoice.paid)}</p></div><div><span className="text-muted-foreground">Balance</span><p className="mt-1 font-semibold text-financial">{formatLKR(invoice.balance)}</p></div></div></div>)}</div> : <EmptyState title="No invoices" description="Record this supplier's first purchase invoice." />}
        </Panel>
        <Panel title="Payment history" description="Cash, bank transfer and cheque batches" action={<button onClick={() => setPaymentOpen(true)} className="text-xs font-semibold text-primary">Add payment</button>}>
          {payments.length ? <div className="divide-y divide-border">{payments.map((payment) => <div key={payment.id} className="flex items-center gap-3 px-5 py-4"><div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary"><CircleDollarSign className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="font-semibold">{payment.code}</p><p className="mt-1 text-xs text-muted-foreground">{paymentMethodLabel(payment.method)} · {formatDate(payment.paymentDate)}</p></div><p className="font-bold text-financial">{formatLKR(payment.amount)}</p></div>)}</div> : <EmptyState title="No payments" description="Record a payment and allocate it to open invoices." />}
        </Panel>
      </div>
      <SupplierForm open={editOpen} onOpenChange={setEditOpen} supplier={supplier} />
      <InvoiceForm open={invoiceOpen} onOpenChange={setInvoiceOpen} supplierId={supplier.id} />
      <PaymentForm open={paymentOpen} onOpenChange={setPaymentOpen} supplierId={supplier.id} />
    </>
  );
}
