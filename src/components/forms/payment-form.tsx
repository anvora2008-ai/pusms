import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Banknote, Landmark, Plus, ReceiptText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { Field, inputClass, Modal, textareaClass } from "@/components/ui/composite";
import { StatusBadge } from "@/components/finance-ui";
import { availableForAllocation, formatLKR } from "@/lib/finance";
import { savePayment } from "@/lib/services";
import { BankCombobox } from "@/components/ui/bank-combobox";
import { CUSTOM_BANKS_KEY, readCustomBanks } from "@/lib/banks";
import type { AllocationDraft, AppData, ChequeDraft, Payment, PaymentDraft, PaymentMethod } from "@/types";

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function blankCheque(): ChequeDraft {
  return { type: "Own Cheque", dateGiven: today(), chequeDate: today(), number: "", description: "", chequeOf: "", amount: 0, allocations: [] };
}

function baseForEditing(data: AppData, paymentId?: string): AppData {
  const oldChequeIds = new Set(data.cheques.filter((cheque) => cheque.paymentId === paymentId).map((cheque) => cheque.id));
  return {
    ...data,
    paymentAllocations: data.paymentAllocations.filter((allocation) => allocation.paymentId !== paymentId),
    chequeAllocations: data.chequeAllocations.filter((allocation) => !oldChequeIds.has(allocation.chequeId)),
    cheques: data.cheques.filter((cheque) => cheque.paymentId !== paymentId),
  };
}

function AllocationEditor({ supplierId, allocations, onChange, amount, data, paymentId, label = "Invoice allocations" }: {
  supplierId: string;
  allocations: AllocationDraft[];
  onChange: (allocations: AllocationDraft[]) => void;
  amount: number;
  data: AppData;
  paymentId?: string | undefined;
  label?: string;
}) {
  const baseData = useMemo(() => baseForEditing(data, paymentId), [data, paymentId]);
  const candidates = useMemo(() => data.invoices
    .filter((invoice) => invoice.supplierId === supplierId)
    .map((invoice) => ({ ...invoice, available: availableForAllocation(invoice.id, baseData) }))
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)), [data.invoices, supplierId, baseData]);
  const allocated = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
  const unallocated = Math.max(0, amount - allocated);

  function update(index: number, patch: Partial<AllocationDraft>) {
    onChange(allocations.map((allocation, itemIndex) => itemIndex === index ? { ...allocation, ...patch } : allocation));
  }

  return (
    <div className="rounded-lg border border-border bg-muted/35 p-4">
      <div className="mb-3 flex items-center justify-between gap-3"><div><h4 className="text-sm font-semibold">{label}</h4><p className="mt-0.5 text-xs text-muted-foreground">Only invoices with an available balance are offered.</p></div><button type="button" disabled={!supplierId} onClick={() => onChange([...allocations, { invoiceId: "", amount: 0 }])} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-accent disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Add invoice</button></div>
      {!supplierId ? <p className="py-4 text-center text-xs text-muted-foreground">Select a supplier first.</p> : allocations.length === 0 ? <p className="py-4 text-center text-xs text-muted-foreground">No allocations yet. Unallocated funds remain available in this payment record.</p> : (
        <div className="grid gap-3">{allocations.map((allocation, index) => {
          const selected = candidates.find((invoice) => invoice.id === allocation.invoiceId);
          const maximum = selected?.available ?? 0;
          return <div key={index} className="grid gap-2 rounded-md bg-card p-3 sm:grid-cols-[1fr_150px_36px] sm:items-end">
            <Field label={`Invoice ${index + 1}`} required><select className={inputClass} value={allocation.invoiceId} onChange={(event) => { const invoiceId = event.target.value; const invoice = candidates.find((item) => item.id === invoiceId); update(index, { invoiceId, amount: invoice?.available ?? 0 }); }} required><option value="">Select outstanding invoice</option>{candidates.filter((invoice) => invoice.available > 0 || invoice.id === allocation.invoiceId).map((invoice) => <option key={invoice.id} value={invoice.id} disabled={allocations.some((item, itemIndex) => itemIndex !== index && item.invoiceId === invoice.id)}>{invoice.code}{invoice.invoiceNumber ? ` · ${invoice.invoiceNumber}` : ""} · {formatLKR(invoice.available)} available</option>)}</select></Field>
            <Field label="Allocation" required hint={selected ? `Up to ${formatLKR(maximum)}` : undefined}><input type="number" aria-label={`Allocation amount ${index + 1}`} min="1" step="1" max={maximum || undefined} className={inputClass} value={allocation.amount || ""} onChange={(event) => update(index, { amount: Number(event.target.value) })} required /></Field>
            <button type="button" aria-label="Remove allocation" onClick={() => onChange(allocations.filter((_, itemIndex) => itemIndex !== index))} className="mb-0.5 grid h-10 w-9 place-items-center rounded-md text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
          </div>;
        })}</div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs"><div><span className="text-muted-foreground">Total allocated</span><p className="mt-1 text-sm font-bold text-financial">{formatLKR(allocated)}</p></div><div className="text-right"><span className="text-muted-foreground">Unallocated</span><p className="mt-1 text-sm font-bold text-financial text-primary">{formatLKR(unallocated)}</p></div></div>
      {allocated > amount && <p className="mt-2 text-xs font-medium text-destructive">Allocations exceed the payment amount.</p>}
    </div>
  );
}

export function PaymentForm({ open, onOpenChange, payment, supplierId, onSaved }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment?: Payment | null;
  supplierId?: string;
  onSaved?: (id: string) => void;
}) {
  const { data } = useAppData();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [paymentDate, setPaymentDate] = useState(today());
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");
  const [location, setLocation] = useState("");
  const [fromBank, setFromBank] = useState("");
  const [toBank, setToBank] = useState("");
  const [allocations, setAllocations] = useState<AllocationDraft[]>([]);
  const [cheques, setCheques] = useState<ChequeDraft[]>([blankCheque()]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const currentCheques = payment ? data.cheques.filter((cheque) => cheque.paymentId === payment.id) : [];
    setMethod(payment?.method ?? "cash");
    setSelectedSupplier(payment?.supplierId ?? supplierId ?? data.suppliers[0]?.id ?? "");
    setPaymentDate(payment?.paymentDate ?? today());
    setAmount(payment?.amount ?? 0);
    setDescription(payment?.description ?? "");
    setReference(payment?.reference ?? "");
    setLocation(payment?.location ?? "");
    setFromBank(payment?.fromBank ?? "");
    setToBank(payment?.toBank ?? "");
    setAllocations(payment ? data.paymentAllocations.filter((allocation) => allocation.paymentId === payment.id).map(({ invoiceId, amount }) => ({ invoiceId, amount })) : []);
    setCheques(payment?.method === "cheque" ? currentCheques.map((cheque) => ({
      id: cheque.id, code: cheque.code, status: cheque.status, type: cheque.type, dateGiven: cheque.dateGiven,
      chequeDate: cheque.chequeDate, number: cheque.number, description: cheque.description, chequeOf: cheque.chequeOf, bank: cheque.bank ?? "",
      amount: cheque.amount, allocations: data.chequeAllocations.filter((allocation) => allocation.chequeId === cheque.id).map(({ invoiceId, amount }) => ({ invoiceId, amount })),
    })) : [blankCheque()]);
  }, [open, payment, supplierId, data]);

  function updateCheque(index: number, patch: Partial<ChequeDraft>) {
    setCheques((current) => current.map((cheque, itemIndex) => itemIndex === index ? { ...cheque, ...patch } : cheque));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const draft: PaymentDraft = { supplierId: selectedSupplier, paymentDate, method, amount, description, reference, location, fromBank, toBank, allocations, cheques };
    try {
      const id = await savePayment(draft, payment?.id);
      toast.success(payment ? "Payment updated and balances recalculated." : "Payment recorded successfully.");
      onOpenChange(false);
      onSaved?.(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save payment.", { duration: 6000 });
    } finally {
      setBusy(false);
    }
  }

  const chequeTotal = cheques.reduce((sum, cheque) => sum + cheque.amount, 0);
  const customBanks = [...readCustomBanks(data.settings.find((setting) => setting.key === CUSTOM_BANKS_KEY)?.value), fromBank, toBank, ...cheques.map((cheque) => cheque.bank ?? "")];
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={payment ? `Edit ${payment.code}` : "Record a payment"} description="Allocate one payment across any number of outstanding supplier invoices." wide>
      <form onSubmit={submit} className="mt-2 grid gap-5">
        <div>
          <span className="mb-2 block text-sm font-medium">Payment method</span>
          <div className="grid grid-cols-3 gap-2">{([
            { value: "cash", label: "Cash", icon: Banknote },
            { value: "bank", label: "Bank Transfer", icon: Landmark },
            { value: "cheque", label: "Cheque", icon: ReceiptText },
          ] as const).map((item) => <button key={item.value} type="button" disabled={Boolean(payment)} onClick={() => setMethod(item.value)} className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs font-semibold transition sm:text-sm ${method === item.value ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted"} disabled:cursor-not-allowed disabled:opacity-70`}><item.icon className="h-4 w-4" />{item.label}</button>)}</div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3"><Field label="Supplier" required><select className={inputClass} value={selectedSupplier} onChange={(event) => { setSelectedSupplier(event.target.value); setAllocations([]); setCheques((current) => current.map((cheque) => ({ ...cheque, allocations: [] }))); }} required><option value="">Select supplier</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field><Field label={method === "bank" ? "Transfer date" : "Payment date"} required><input type="date" className={inputClass} value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required /></Field>{method !== "cheque" && <Field label="Amount (LKR)" required><input type="number" min="1" step="1" className={inputClass} value={amount || ""} onChange={(event) => setAmount(Number(event.target.value))} required /></Field>}</div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Invoice number / reference"><input className={inputClass} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Optional payment reference" /></Field><Field label="Invoice for / Location"><input className={inputClass} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Optional project or location" /></Field></div>
        {method === "bank" && <div className="grid gap-4 sm:grid-cols-2"><BankCombobox label="From bank" value={fromBank} onChange={setFromBank} customBanks={customBanks} /><BankCombobox label="To bank" value={toBank} onChange={setToBank} customBanks={customBanks} /></div>}
        <Field label="Payment description"><textarea className={textareaClass} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Notes about this payment" /></Field>

        {method !== "cheque" ? <AllocationEditor supplierId={selectedSupplier} allocations={allocations} onChange={setAllocations} amount={amount} data={data} paymentId={payment?.id} /> : (
          <div className="grid gap-4">
            <div className="flex items-center justify-between rounded-lg bg-primary/10 px-4 py-3"><div><p className="text-xs font-medium text-muted-foreground">Payment batch total</p><p className="text-lg font-bold text-financial text-primary">{formatLKR(chequeTotal)}</p></div><button type="button" onClick={() => setCheques([...cheques, blankCheque()])} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add cheque</button></div>
            {cheques.map((cheque, index) => <div key={cheque.id ?? index} className="rounded-xl border border-border bg-card p-4">
              <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><h3 className="font-semibold">{cheque.code ?? `Cheque ${index + 1}`}</h3>{cheque.status && <StatusBadge status={cheque.status} />}</div>{cheques.length > 1 && <button type="button" onClick={() => setCheques(cheques.filter((_, itemIndex) => itemIndex !== index))} className="text-destructive" aria-label="Remove cheque"><Trash2 className="h-4 w-4" /></button>}</div>
              <div className="grid gap-4 sm:grid-cols-3"><Field label="Cheque type" required><select className={inputClass} value={cheque.type} onChange={(event) => updateCheque(index, { type: event.target.value as ChequeDraft["type"] })}><option>Own Cheque</option><option>Party Cheque</option></select></Field><Field label="Cheque number"><input className={inputClass} value={cheque.number} onChange={(event) => updateCheque(index, { number: event.target.value })} /></Field><Field label="Amount (LKR)" required><input type="number" min="1" step="1" className={inputClass} value={cheque.amount || ""} onChange={(event) => updateCheque(index, { amount: Number(event.target.value) })} required /></Field><Field label="Date given"><input type="date" className={inputClass} value={cheque.dateGiven} onChange={(event) => updateCheque(index, { dateGiven: event.target.value })} /></Field><Field label="Cheque date" required><input type="date" className={inputClass} value={cheque.chequeDate} onChange={(event) => updateCheque(index, { chequeDate: event.target.value })} required /></Field><Field label="Cheque of" required hint="Bank, account or party"><input className={inputClass} value={cheque.chequeOf} onChange={(event) => updateCheque(index, { chequeOf: event.target.value })} required /></Field></div>
              <div className="mt-4"><BankCombobox label={`Cheque ${index + 1} bank`} value={cheque.bank ?? ""} onChange={(bank) => updateCheque(index, { bank })} customBanks={customBanks} /></div>
              <div className="mt-4"><Field label="Cheque description"><input className={inputClass} value={cheque.description} onChange={(event) => updateCheque(index, { description: event.target.value })} /></Field></div>
              <div className="mt-4"><AllocationEditor label="Cheque invoice allocations" supplierId={selectedSupplier} allocations={cheque.allocations} onChange={(next) => updateCheque(index, { allocations: next })} amount={cheque.amount} data={data} paymentId={payment?.id} /></div>
            </div>)}
          </div>
        )}
        <div className="sticky bottom-0 -mx-6 flex justify-end gap-2 border-t border-border bg-card px-6 py-4"><button type="button" onClick={() => onOpenChange(false)} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button><button disabled={busy || !data.suppliers.length} className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">{busy ? "Saving transaction…" : payment ? "Save & recalculate" : "Record payment"}</button></div>
      </form>
    </Modal>
  );
}
