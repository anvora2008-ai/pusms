import { db, databaseTables } from "@/lib/db";
import { readAllData, updateSetting } from "@/lib/services";
import type { AppData } from "@/types";

export const BACKUP_FORMAT = "ami-purchasing-json-backup";
export const BACKUP_VERSION = 1;

export interface AMiBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: AppData;
}

export async function createBackupJson(): Promise<string> {
  return db.transaction("rw", databaseTables, async () => {
    const exportedAt = new Date().toISOString();
    await updateSetting("lastBackupAt", exportedAt);
    const data = await readAllData();
    const backup: AMiBackup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt, data };
    return JSON.stringify(backup, null, 2);
  });
}

export async function verifyLocalDatabase(): Promise<void> {
  await db.transaction("r", databaseTables, async () => {
    validateBackupJson(JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: await readAllData() }));
  });
}

export function validateBackupJson(text: string): AMiBackup {
  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch { throw new Error("This file is not valid JSON."); }
  if (!parsed || typeof parsed !== "object") throw new Error("This is not a PurMS backup.");
  const candidate = parsed as Partial<AMiBackup>;
  if (candidate.format !== BACKUP_FORMAT || candidate.version !== BACKUP_VERSION) {
    throw new Error("This backup format or version is not supported.");
  }
  if (!candidate.data || typeof candidate.data !== "object") throw new Error("The backup contains no database records.");
  for (const table of databaseTables) {
    if (!Array.isArray(candidate.data[table])) throw new Error(`The backup is missing the ${table} table.`);
  }
  const data = candidate.data;
  const supplierIds = new Set(data.suppliers.map((item) => item.id));
  const invoiceIds = new Set(data.invoices.map((item) => item.id));
  const paymentIds = new Set(data.payments.map((item) => item.id));
  const chequeIds = new Set(data.cheques.map((item) => item.id));
  for (const invoice of data.invoices) {
    if (!invoice.id || !supplierIds.has(invoice.supplierId) || !Number.isInteger(invoice.amount) || invoice.amount <= 0 || !invoice.purchaseDate) throw new Error("Invoice integrity validation failed.");
  }
  for (const payment of data.payments) {
    if ([payment.fromBank, payment.toBank].some((bank) => bank !== undefined && typeof bank !== "string")) throw new Error("Payment bank details must be text.");
    if (!payment.id || !supplierIds.has(payment.supplierId) || !Number.isInteger(payment.amount) || payment.amount <= 0 || !payment.paymentDate) throw new Error("Payment integrity validation failed.");
  }
  for (const cheque of data.cheques) {
    if (cheque.bank !== undefined && typeof cheque.bank !== "string") throw new Error("Cheque bank details must be text.");
    if (!cheque.id || !paymentIds.has(cheque.paymentId) || !Number.isInteger(cheque.amount) || cheque.amount <= 0 || !["Pending", "Passed", "Returned"].includes(cheque.status)) throw new Error("Cheque integrity validation failed.");
  }
  for (const allocation of data.paymentAllocations) {
    if (!paymentIds.has(allocation.paymentId) || !invoiceIds.has(allocation.invoiceId) || !Number.isInteger(allocation.amount) || allocation.amount <= 0) throw new Error("Payment allocation integrity validation failed.");
  }
  for (const allocation of data.chequeAllocations) {
    if (!chequeIds.has(allocation.chequeId) || !invoiceIds.has(allocation.invoiceId) || !Number.isInteger(allocation.amount) || allocation.amount <= 0) throw new Error("Cheque allocation integrity validation failed.");
  }
  for (const history of data.chequeStatusHistory) {
    if (!chequeIds.has(history.chequeId)) throw new Error("Cheque history integrity validation failed.");
  }
  if (new Set(data.suppliers.map((item) => item.id)).size !== data.suppliers.length || data.suppliers.some((item) => !item.id || !item.name.trim())) {
    throw new Error("Supplier integrity validation failed.");
  }
  const paymentById = new Map(data.payments.map((payment) => [payment.id, payment]));
  const chequeById = new Map(data.cheques.map((cheque) => [cheque.id, cheque]));
  const directTotals = new Map<string, number>();
  const chequeTotals = new Map<string, number>();
  const directPairs = new Set<string>();
  const chequePairs = new Set<string>();
  const reservedByInvoice = new Map<string, number>();
  for (const allocation of data.paymentAllocations) {
    const payment = paymentById.get(allocation.paymentId);
    if (!payment) throw new Error("Payment allocation integrity validation failed.");
    if (data.invoices.find((item) => item.id === allocation.invoiceId)?.supplierId !== payment.supplierId) throw new Error("Allocation supplier mismatch.");
    if (payment.method === "cheque") throw new Error("Direct allocations cannot belong to a cheque payment.");
    const pair = `${allocation.paymentId}:${allocation.invoiceId}`;
    if (directPairs.has(pair)) throw new Error("Duplicate payment allocation detected.");
    directPairs.add(pair);
    directTotals.set(payment.id, (directTotals.get(payment.id) ?? 0) + allocation.amount);
    reservedByInvoice.set(allocation.invoiceId, (reservedByInvoice.get(allocation.invoiceId) ?? 0) + allocation.amount);
  }
  for (const allocation of data.chequeAllocations) {
    const cheque = chequeById.get(allocation.chequeId);
    if (!cheque) throw new Error("Cheque allocation integrity validation failed.");
    if (data.invoices.find((item) => item.id === allocation.invoiceId)?.supplierId !== paymentById.get(cheque.paymentId)?.supplierId) throw new Error("Allocation supplier mismatch.");
    if (paymentById.get(cheque.paymentId)?.method !== "cheque") throw new Error("Cheque allocation has an invalid payment method.");
    const pair = `${allocation.chequeId}:${allocation.invoiceId}`;
    if (chequePairs.has(pair)) throw new Error("Duplicate cheque allocation detected.");
    chequePairs.add(pair);
    chequeTotals.set(cheque.id, (chequeTotals.get(cheque.id) ?? 0) + allocation.amount);
    if (cheque.status !== "Returned") reservedByInvoice.set(allocation.invoiceId, (reservedByInvoice.get(allocation.invoiceId) ?? 0) + allocation.amount);
  }
  for (const payment of data.payments) {
    if (!["cash", "bank", "cheque"].includes(payment.method)) throw new Error("Payment method integrity validation failed.");
    if ((directTotals.get(payment.id) ?? 0) > payment.amount) throw new Error("Payment allocations exceed a payment amount.");
    const chequesForPayment = data.cheques.filter((cheque) => cheque.paymentId === payment.id);
    if (payment.method === "cheque" && chequesForPayment.reduce((sum, cheque) => sum + cheque.amount, 0) !== payment.amount) throw new Error("Cheque batch total integrity validation failed.");
    if (payment.method !== "cheque" && chequesForPayment.length) throw new Error("A direct payment cannot contain cheques.");
  }
  for (const cheque of data.cheques) {
    if ((chequeTotals.get(cheque.id) ?? 0) > cheque.amount) throw new Error("Cheque allocations exceed a cheque amount.");
  }
  for (const invoice of data.invoices) {
    if ((reservedByInvoice.get(invoice.id) ?? 0) > invoice.amount) throw new Error("Invoice allocations exceed an invoice balance.");
  }
  const pinned = data.suppliers.filter((supplier) => supplier.pinned);
  if (pinned.length > 5 || pinned.some((supplier) => !Number.isInteger(supplier.pinnedOrder) || (supplier.pinnedOrder ?? 0) < 1) || new Set(pinned.map((supplier) => supplier.pinnedOrder)).size !== pinned.length) throw new Error("Pinned supplier integrity validation failed.");
  for (const table of databaseTables) {
    const rows = data[table] as unknown as Record<string, unknown>[];
    const key = table === "settings" ? "key" : "id";
    if (new Set(rows.map((row) => row[key])).size !== rows.length || rows.some((row) => typeof row[key] !== "string" || !row[key])) throw new Error(`${table} identity validation failed.`);
  }
  return candidate as AMiBackup;
}

export async function restoreBackupJson(text: string): Promise<void> {
  const backup = validateBackupJson(text);
  await db.transaction("rw", databaseTables, async () => {
    for (const table of databaseTables) await db.table(table).clear();
    for (const table of databaseTables) {
      const rows = backup.data[table];
      if (rows.length) await db.table(table).bulkAdd(rows);
    }
    await db.activityLogs.add({ id: crypto.randomUUID(), action: "Restored", entity: "Database", entityId: "local", detail: "Restored a validated local JSON backup.", createdAt: new Date().toISOString() });
  });
}

export function downloadTextFile(contents: string, filename: string) {
  const blob = new Blob([contents], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
