import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Modal, Field, inputClass, textareaClass } from "@/components/ui/composite";
import { useAppData } from "@/components/app-provider";
import { saveInvoice } from "@/lib/services";
import { summarizeInvoice, formatLKR } from "@/lib/finance";
import type { Invoice } from "@/types";

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function InvoiceForm({ open, onOpenChange, invoice, supplierId, onSaved }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice?: Invoice | null;
  supplierId?: string;
  onSaved?: (id: string) => void;
}) {
  const { data } = useAppData();
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [amount, setAmount] = useState(0);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedSupplier(invoice?.supplierId ?? supplierId ?? data.suppliers[0]?.id ?? "");
      setPurchaseDate(invoice?.purchaseDate ?? today());
      setAmount(invoice?.amount ?? 0);
      setInvoiceNumber(invoice?.invoiceNumber ?? "");
      setDescription(invoice?.description ?? "");
    }
  }, [open, invoice, supplierId, data.suppliers]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const id = await saveInvoice({ ...(invoice ? { id: invoice.id } : {}), supplierId: selectedSupplier, purchaseDate, amount, invoiceNumber, description });
      toast.success(invoice ? "Invoice updated and balances recalculated." : "Invoice recorded.");
      onOpenChange(false);
      onSaved?.(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save invoice.");
    } finally {
      setBusy(false);
    }
  }

  const summary = invoice ? summarizeInvoice(invoice, data) : null;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={invoice ? `Edit ${invoice.code}` : "Record a purchase invoice"} description="Invoice status is calculated automatically from successful payments.">
      <form onSubmit={submit} className="mt-2 grid gap-4">
        <Field label="Supplier" required><select className={inputClass} value={selectedSupplier} onChange={(event) => setSelectedSupplier(event.target.value)} required><option value="">Select supplier</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Purchase date" required><input type="date" className={inputClass} value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} required /></Field><Field label="Invoice amount (LKR)" required><input type="number" min="1" step="1" className={inputClass} value={amount || ""} onChange={(event) => setAmount(Number(event.target.value))} placeholder="0" required /></Field></div>
        <Field label="Supplier invoice number"><input className={inputClass} value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} placeholder="Optional external reference" /></Field>
        <Field label="Description"><textarea className={textareaClass} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Purchased items or notes" /></Field>
        {summary && summary.reserved > 0 && <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs leading-5 text-warning-foreground">Active allocations: {formatLKR(summary.reserved)}. The invoice amount cannot be reduced below this total.</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-4"><button type="button" onClick={() => onOpenChange(false)} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button><button disabled={busy || !data.suppliers.length} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">{busy ? "Saving…" : invoice ? "Save changes" : "Record invoice"}</button></div>
      </form>
    </Modal>
  );
}
