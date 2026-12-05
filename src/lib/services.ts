import { db, databaseTables } from "@/lib/db";
import { availableForAllocation } from "@/lib/finance";
import { rememberBankNames } from "@/lib/banks";
import type {
  AllocationDraft,
  AppData,
  ChequeDraft,
  ChequeStatus,
  Invoice,
  PaymentDraft,
  Supplier,
} from "@/types";

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

export async function readAllData(): Promise<AppData> {
  const [
    suppliers,
    invoices,
    payments,
    paymentAllocations,
    cheques,
    chequeAllocations,
    chequeStatusHistory,
    activityLogs,
    settings,
  ] = await Promise.all([
    db.suppliers.toArray(),
    db.invoices.toArray(),
    db.payments.toArray(),
    db.paymentAllocations.toArray(),
    db.cheques.toArray(),
    db.chequeAllocations.toArray(),
    db.chequeStatusHistory.toArray(),
    db.activityLogs.toArray(),
    db.settings.toArray(),
  ]);
  return {
    suppliers,
    invoices,
    payments,
    paymentAllocations,
    cheques,
    chequeAllocations,
    chequeStatusHistory,
    activityLogs,
    settings,
  };
}

async function nextCode(
  prefix: string,
  existingCodes: string[],
  width = 4,
): Promise<string> {
  const used = new Set(existingCodes);
  let number = used.size + 1;
  let code = `${prefix}-${String(number).padStart(width, "0")}`;
  while (used.has(code)) {
    number += 1;
    code = `${prefix}-${String(number).padStart(width, "0")}`;
  }
  return code;
}

async function log(action: string, entity: string, entityId: string, detail: string) {
  await db.activityLogs.add({ id: id(), action, entity, entityId, detail, createdAt: now() });
}

function positiveInteger(value: number, label: string) {
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${label} must be a positive whole LKR amount.`);
}

export async function saveSupplier(input: {
  id?: string;
  name: string;
  description: string;
  phone: string;
}) {
  const name = input.name.trim();
  if (!name) throw new Error("Supplier name is required.");
  return db.transaction("rw", [db.suppliers, db.invoices, db.payments, db.activityLogs], async () => {
    const timestamp = now();
    if (input.id) {
      const existing = await db.suppliers.get(input.id);
      if (!existing) throw new Error("Supplier not found.");
      const duplicate = await db.suppliers
        .filter((supplier) => supplier.id !== input.id && supplier.name.toLowerCase() === name.toLowerCase())
        .first();
      if (duplicate) throw new Error("A supplier with this name already exists.");
      await db.suppliers.update(input.id, { name, description: input.description.trim(), phone: input.phone.trim(), updatedAt: timestamp });
      await log("Updated", "Supplier", input.id, `Updated ${name}.`);
      return input.id;
    }
    const duplicate = await db.suppliers.where("name").equalsIgnoreCase(name).first();
    if (duplicate) throw new Error("A supplier with this name already exists.");
    const supplierId = id();
    const code = await nextCode("SUP", (await db.suppliers.toArray()).map((supplier) => supplier.code), 3);
    await db.suppliers.add({
      id: supplierId,
      code,
      name,
      description: input.description.trim(),
      phone: input.phone.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
      pinned: false,
      pinnedOrder: 0,
    });
    await log("Created", "Supplier", supplierId, `Added ${name}.`);
    return supplierId;
  });
}

export async function deleteSupplier(supplierId: string) {
  return db.transaction("rw", [db.suppliers, db.invoices, db.payments, db.activityLogs], async () => {
    const supplier = await db.suppliers.get(supplierId);
    if (!supplier) throw new Error("Supplier not found.");
    const [invoiceCount, paymentCount] = await Promise.all([
      db.invoices.where("supplierId").equals(supplierId).count(),
      db.payments.where("supplierId").equals(supplierId).count(),
    ]);
    if (invoiceCount || paymentCount) {
      throw new Error("This supplier has financial history and cannot be deleted.");
    }
    await db.suppliers.delete(supplierId);
    await log("Deleted", "Supplier", supplierId, `Deleted ${supplier.name}.`);
  });
}

export async function saveInvoice(input: {
  id?: string;
  supplierId: string;
  purchaseDate: string;
  amount: number;
  invoiceNumber: string;
  description: string;
}) {
  if (!input.supplierId) throw new Error("Select a supplier.");
  if (!input.purchaseDate) throw new Error("Purchase date is required.");
  positiveInteger(input.amount, "Invoice amount");
  return db.transaction("rw", databaseTables, async () => {
    const supplier = await db.suppliers.get(input.supplierId);
    if (!supplier) throw new Error("The selected supplier no longer exists.");
    const timestamp = now();
    if (input.id) {
      const existing = await db.invoices.get(input.id);
      if (!existing) throw new Error("Invoice not found.");
      const data = await readAllData();
      if (existing.supplierId !== input.supplierId && (data.paymentAllocations.some((a) => a.invoiceId === input.id) || data.chequeAllocations.some((a) => a.invoiceId === input.id))) {
        throw new Error("An invoice with payment history cannot move to another supplier.");
      }
      const reserved = data.paymentAllocations
        .filter((allocation) => allocation.invoiceId === input.id)
        .reduce((sum, allocation) => sum + allocation.amount, 0) +
        data.chequeAllocations
          .filter((allocation) => {
            const cheque = data.cheques.find((item) => item.id === allocation.chequeId);
            return allocation.invoiceId === input.id && cheque?.status !== "Returned";
          })
          .reduce((sum, allocation) => sum + allocation.amount, 0);
      if (input.amount < reserved) {
        throw new Error(`Amount cannot be below the allocated total of Rs. ${reserved.toLocaleString()}.`);
      }
      await db.invoices.update(input.id, {
        supplierId: input.supplierId,
        purchaseDate: input.purchaseDate,
        amount: input.amount,
        invoiceNumber: input.invoiceNumber.trim(),
        description: input.description.trim(),
        updatedAt: timestamp,
      });
      await log("Updated", "Invoice", input.id, `Updated ${existing.code}.`);
      return input.id;
    }
    const invoiceId = id();
    const code = await nextCode("INV", (await db.invoices.toArray()).map((invoice) => invoice.code));
    const invoice: Invoice = {
      id: invoiceId,
      code,
      supplierId: input.supplierId,
      purchaseDate: input.purchaseDate,
      amount: input.amount,
      invoiceNumber: input.invoiceNumber.trim(),
      description: input.description.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.invoices.add(invoice);
    await log("Created", "Invoice", invoiceId, `Recorded ${code} for ${supplier.name}.`);
    return invoiceId;
  });
}

export async function deleteInvoice(invoiceId: string) {
  return db.transaction("rw", databaseTables, async () => {
    const invoice = await db.invoices.get(invoiceId);
    if (!invoice) throw new Error("Invoice not found.");
    const [direct, cheque] = await Promise.all([
      db.paymentAllocations.where("invoiceId").equals(invoiceId).first(),
      db.chequeAllocations.where("invoiceId").equals(invoiceId).first(),
    ]);
    if (direct || cheque) throw new Error("This invoice has payment history and cannot be deleted.");
    await db.invoices.delete(invoiceId);
    await log("Deleted", "Invoice", invoiceId, `Deleted ${invoice.code}.`);
  });
}

function validateAllocationGroups(
  groups: { allocations: AllocationDraft[]; active: boolean; label: string }[],
  supplierId: string,
  data: AppData,
) {
  const additions = new Map<string, number>();
  for (const group of groups) {
    const seen = new Set<string>();
    for (const allocation of group.allocations) {
      positiveInteger(allocation.amount, "Allocation amount");
      if (!allocation.invoiceId) throw new Error(`Select an invoice for every allocation in ${group.label}.`);
      if (seen.has(allocation.invoiceId)) throw new Error(`An invoice can appear only once in ${group.label}.`);
      seen.add(allocation.invoiceId);
      const invoice = data.invoices.find((item) => item.id === allocation.invoiceId);
      if (!invoice || invoice.supplierId !== supplierId) {
        throw new Error("Allocations must belong to the selected supplier's invoices.");
      }
      if (group.active) additions.set(allocation.invoiceId, (additions.get(allocation.invoiceId) ?? 0) + allocation.amount);
    }
  }
  for (const [invoiceId, amount] of additions) {
    if (amount > availableForAllocation(invoiceId, data)) {
      const invoice = data.invoices.find((item) => item.id === invoiceId);
      throw new Error(`Allocations exceed the available balance for ${invoice?.code ?? "an invoice"}.`);
    }
  }
}

export async function savePayment(draft: PaymentDraft, paymentId?: string) {
  if (!draft.supplierId) throw new Error("Select a supplier.");
  if (!draft.paymentDate) throw new Error("Payment date is required.");
  return db.transaction("rw", databaseTables, async () => {
    const timestamp = now();
    const existing = paymentId ? await db.payments.get(paymentId) : undefined;
    if (paymentId && !existing) throw new Error("Payment not found.");
    if (existing && existing.method !== draft.method) throw new Error("Payment method cannot be changed while editing.");
    const supplier = await db.suppliers.get(draft.supplierId);
    if (!supplier) throw new Error("The selected supplier no longer exists.");
    const data = await readAllData();
    const oldChequeIds = new Set(data.cheques.filter((cheque) => cheque.paymentId === paymentId).map((cheque) => cheque.id));
    const baseData: AppData = {
      ...data,
      paymentAllocations: data.paymentAllocations.filter((allocation) => allocation.paymentId !== paymentId),
      chequeAllocations: data.chequeAllocations.filter((allocation) => !oldChequeIds.has(allocation.chequeId)),
      cheques: data.cheques.filter((cheque) => cheque.paymentId !== paymentId),
    };
    let amount = draft.amount;
    let paymentCode = existing?.code;
    if (!paymentCode) paymentCode = await nextCode("PAY", data.payments.map((payment) => payment.code));

    if (draft.method === "cheque") {
      if (!draft.cheques.length) throw new Error("Add at least one cheque.");
      amount = 0;
      const groups: { allocations: AllocationDraft[]; active: boolean; label: string }[] = [];
      const retainedChequeIds = new Set<string>();
      for (const [index, cheque] of draft.cheques.entries()) {
        if (cheque.id) {
          if (!oldChequeIds.has(cheque.id) || retainedChequeIds.has(cheque.id)) throw new Error("Cheque records must belong to this payment and appear only once.");
          retainedChequeIds.add(cheque.id);
        }
        positiveInteger(cheque.amount, `Cheque ${index + 1} amount`);
        if (!cheque.chequeDate) throw new Error(`Cheque ${index + 1} date is required.`);
        if (!cheque.chequeOf.trim()) throw new Error(`Cheque ${index + 1} bank/account/party details are required.`);
        const status = cheque.id ? data.cheques.find((item) => item.id === cheque.id)?.status ?? "Pending" : "Pending";
        const allocationTotal = cheque.allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
        if (allocationTotal > cheque.amount) throw new Error(`Cheque ${index + 1} allocations exceed its amount.`);
        groups.push({ allocations: cheque.allocations, active: status !== "Returned", label: `cheque ${index + 1}` });
        amount += cheque.amount;
      }
      validateAllocationGroups(groups, draft.supplierId, baseData);
    } else {
      positiveInteger(amount, "Payment amount");
      const allocationTotal = draft.allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
      if (allocationTotal > amount) throw new Error("Total allocations cannot exceed the payment amount.");
      validateAllocationGroups([{ allocations: draft.allocations, active: true, label: "this payment" }], draft.supplierId, baseData);
    }

    const finalPaymentId = paymentId ?? id();
    await db.payments.put({
      id: finalPaymentId,
      code: paymentCode,
      supplierId: draft.supplierId,
      paymentDate: draft.paymentDate,
      method: draft.method,
      amount,
      description: draft.description.trim(),
      reference: draft.reference.trim(),
      location: draft.location.trim(),
      ...(draft.method === "bank" ? { fromBank: draft.fromBank?.trim() ?? "", toBank: draft.toBank?.trim() ?? "" } : {}),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    });

    await db.paymentAllocations.where("paymentId").equals(finalPaymentId).delete();
    for (const chequeId of oldChequeIds) await db.chequeAllocations.where("chequeId").equals(chequeId).delete();

    if (draft.method === "cheque") {
      const retainedIds = new Set(draft.cheques.flatMap((cheque) => (cheque.id ? [cheque.id] : [])));
      for (const oldId of oldChequeIds) {
        if (!retainedIds.has(oldId)) {
          await db.chequeStatusHistory.where("chequeId").equals(oldId).delete();
          await db.cheques.delete(oldId);
        }
      }
      for (const cheque of draft.cheques) {
        const old = cheque.id ? data.cheques.find((item) => item.id === cheque.id) : undefined;
        const chequeId = old?.id ?? id();
        const code = old?.code ?? (await nextCode("CHQ", (await db.cheques.toArray()).map((item) => item.code)));
        await db.cheques.put({
          id: chequeId,
          code,
          paymentId: finalPaymentId,
          type: cheque.type,
          dateGiven: cheque.dateGiven,
          chequeDate: cheque.chequeDate,
          number: cheque.number.trim(),
          description: cheque.description.trim(),
          chequeOf: cheque.chequeOf.trim(),
          bank: cheque.bank?.trim() ?? "",
          amount: cheque.amount,
          status: old?.status ?? "Pending",
          createdAt: old?.createdAt ?? timestamp,
          updatedAt: timestamp,
        });
        if (!old) {
          await db.chequeStatusHistory.add({
            id: id(), chequeId, fromStatus: null, toStatus: "Pending", changedAt: timestamp, note: "Cheque recorded",
          });
        }
        for (const allocation of cheque.allocations) {
          await db.chequeAllocations.add({ id: id(), chequeId, invoiceId: allocation.invoiceId, amount: allocation.amount, createdAt: timestamp });
        }
      }
    } else {
      for (const oldId of oldChequeIds) {
        await db.chequeStatusHistory.where("chequeId").equals(oldId).delete();
        await db.cheques.delete(oldId);
      }
      for (const allocation of draft.allocations) {
        await db.paymentAllocations.add({ id: id(), paymentId: finalPaymentId, invoiceId: allocation.invoiceId, amount: allocation.amount, createdAt: timestamp });
      }
    }
    await rememberBankNames(draft.method === "bank" ? [draft.fromBank ?? "", draft.toBank ?? ""] : draft.method === "cheque" ? draft.cheques.map((cheque) => cheque.bank ?? "") : []);
    await log(existing ? "Updated" : "Created", "Payment", finalPaymentId, `${existing ? "Updated" : "Recorded"} ${paymentCode} for ${supplier.name}.`);
    return finalPaymentId;
  });
}

export async function deletePayment(paymentId: string) {
  return db.transaction("rw", databaseTables, async () => {
    const payment = await db.payments.get(paymentId);
    if (!payment) throw new Error("Payment not found.");
    const cheques = await db.cheques.where("paymentId").equals(paymentId).toArray();
    for (const cheque of cheques) {
      await db.chequeAllocations.where("chequeId").equals(cheque.id).delete();
      await db.chequeStatusHistory.where("chequeId").equals(cheque.id).delete();
    }
    await db.cheques.where("paymentId").equals(paymentId).delete();
    await db.paymentAllocations.where("paymentId").equals(paymentId).delete();
    await db.payments.delete(paymentId);
    await log("Deleted", "Payment", paymentId, `Deleted ${payment.code}; invoice balances were recalculated.`);
  });
}

export async function updateChequeStatus(chequeId: string, toStatus: ChequeStatus, note = "") {
  return db.transaction("rw", databaseTables, async () => {
    const cheque = await db.cheques.get(chequeId);
    if (!cheque) throw new Error("Cheque not found.");
    if (cheque.status === toStatus) throw new Error(`Cheque is already ${toStatus.toLowerCase()}.`);
    if (toStatus === "Pending") throw new Error("Cheques cannot be moved back to pending.");
    if (toStatus === "Passed") {
      const data = await readAllData();
      const baseData: AppData = {
        ...data,
        cheques: data.cheques.filter((item) => item.id !== chequeId),
        chequeAllocations: data.chequeAllocations.filter((item) => item.chequeId !== chequeId),
      };
      const allocations = data.chequeAllocations.filter((item) => item.chequeId === chequeId);
      for (const allocation of allocations) {
        if (allocation.amount > availableForAllocation(allocation.invoiceId, baseData)) {
          throw new Error("Passing this cheque would exceed an invoice balance. Review its allocations first.");
        }
      }
    }
    const timestamp = now();
    await db.cheques.update(chequeId, { status: toStatus, updatedAt: timestamp });
    await db.chequeStatusHistory.add({ id: id(), chequeId, fromStatus: cheque.status, toStatus, changedAt: timestamp, note: note || `Marked ${toStatus.toLowerCase()}.` });
    await log("Status changed", "Cheque", chequeId, `${cheque.code}: ${cheque.status} → ${toStatus}. Invoice balances recalculated.`);
  });
}

export async function deleteCheque(chequeId: string) {
  return db.transaction("rw", databaseTables, async () => {
    const cheque = await db.cheques.get(chequeId);
    if (!cheque) throw new Error("Cheque not found.");
    const payment = await db.payments.get(cheque.paymentId);
    const siblingCount = await db.cheques.where("paymentId").equals(cheque.paymentId).count();
    await db.chequeAllocations.where("chequeId").equals(chequeId).delete();
    await db.chequeStatusHistory.where("chequeId").equals(chequeId).delete();
    await db.cheques.delete(chequeId);
    if (siblingCount <= 1) {
      await db.payments.delete(cheque.paymentId);
    } else if (payment) {
      await db.payments.update(payment.id, { amount: Math.max(0, payment.amount - cheque.amount), updatedAt: now() });
    }
    await log("Deleted", "Cheque", chequeId, `Deleted ${cheque.code}; affected invoice balances were recalculated.`);
  });
}

export async function updateSetting(key: string, value: string) {
  await db.settings.put({ key, value });
}

export async function getSupplierById(supplierId: string): Promise<Supplier | undefined> {
  return db.suppliers.get(supplierId);
}

export async function toggleSupplierPin(supplierId: string) {
  return db.transaction("rw", [db.suppliers, db.activityLogs], async () => {
    const supplier = await db.suppliers.get(supplierId);
    if (!supplier) throw new Error("Supplier not found.");
    const pinned = await db.suppliers.filter((item) => Boolean(item.pinned)).toArray();
    if (!supplier.pinned && pinned.length >= 5) throw new Error("You can pin a maximum of 5 suppliers. Unpin one first.");
    const nextOrder = Math.max(0, ...pinned.map((item) => item.pinnedOrder ?? 0)) + 1;
    await db.suppliers.update(supplierId, { pinned: !supplier.pinned, pinnedOrder: supplier.pinned ? 0 : nextOrder, updatedAt: now() });
    await log(supplier.pinned ? "Unpinned" : "Pinned", "Supplier", supplierId, `${supplier.pinned ? "Unpinned" : "Pinned"} ${supplier.name}.`);
  });
}
