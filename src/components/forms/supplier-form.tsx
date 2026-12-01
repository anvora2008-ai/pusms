import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Modal, Field, inputClass, textareaClass } from "@/components/ui/composite";
import { saveSupplier } from "@/lib/services";
import type { Supplier } from "@/types";

export function SupplierForm({ open, onOpenChange, supplier, onSaved }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplier?: Supplier | null;
  onSaved?: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(supplier?.name ?? "");
      setDescription(supplier?.description ?? "");
      setPhone(supplier?.phone ?? "");
    }
  }, [open, supplier]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const id = await saveSupplier({ ...(supplier ? { id: supplier.id } : {}), name, description, phone });
      toast.success(supplier ? "Supplier updated." : "Supplier added.");
      onOpenChange(false);
      onSaved?.(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save supplier.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={supplier ? "Edit supplier" : "Add a supplier"} description="Maintain the supplier details used across invoices and payments.">
      <form onSubmit={submit} className="mt-2 grid gap-4">
        <Field label="Supplier name" required><input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} placeholder="Company or supplier name" required autoFocus /></Field>
        <Field label="Phone number"><input className={inputClass} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. +94 77 123 4567" /></Field>
        <Field label="Description"><textarea className={textareaClass} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Products, services or account notes" /></Field>
        <div className="flex justify-end gap-2 border-t border-border pt-4"><button type="button" onClick={() => onOpenChange(false)} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button><button disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">{busy ? "Saving…" : supplier ? "Save changes" : "Add supplier"}</button></div>
      </form>
    </Modal>
  );
}
