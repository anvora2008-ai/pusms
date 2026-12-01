import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  deleteInvoice,
  deletePayment,
  deleteSupplier,
  readAllData,
  saveInvoice,
  savePayment,
  saveSupplier,
  updateChequeStatus,
} from "@/lib/services";
import { availableForAllocation, successfulPaymentTotal, summarizeInvoice } from "@/lib/finance";
import { createBackupJson, restoreBackupJson, validateBackupJson } from "@/lib/backup";
import { selectReportInvoices } from "@/lib/reports";
import type { PaymentDraft } from "@/types";

const emptyPayment = (supplierId: string): PaymentDraft => ({
  supplierId,
  paymentDate: "2026-11-15",
  method: "cash",
  amount: 0,
  description: "",
  reference: "",
  location: "",
  allocations: [],
  cheques: [],
});

async function supplier(name = "Colombo Office Supplies") {
  return saveSupplier({ name, description: "Office equipment", phone: "+94 77 123 4567" });
}

async function invoice(supplierId: string, amount: number, purchaseDate = "2026-11-10") {
  return saveInvoice({ supplierId, purchaseDate, amount, invoiceNumber: "", description: "" });
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterAll(() => db.close());

describe("Supplier and invoice safety", () => {
  it("blocks supplier deletion when financial history exists", async () => {
    const supplierId = await supplier();
    const invoiceId = await invoice(supplierId, 100_000);
    await expect(deleteSupplier(supplierId)).rejects.toThrow("financial history");
    await expect(deleteInvoice(invoiceId)).resolves.toBeUndefined();
    await expect(deleteSupplier(supplierId)).resolves.toBeUndefined();
  });

  it("derives Pending, Partial and Achieved from successful allocations", async () => {
    const supplierId = await supplier();
    const invoiceId = await invoice(supplierId, 100_000);
    let data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data).status).toBe("Pending");
    await savePayment({ ...emptyPayment(supplierId), amount: 40_000, allocations: [{ invoiceId, amount: 40_000 }] });
    data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 40_000, balance: 60_000, status: "Partial" });
    await savePayment({ ...emptyPayment(supplierId), amount: 60_000, allocations: [{ invoiceId, amount: 60_000 }] });
    data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 100_000, balance: 0, status: "Achieved" });
    expect(availableForAllocation(invoiceId, data)).toBe(0);
  });
});

describe("Payment allocation integrity", () => {
  it("settles three invoices with one payment without exceeding balances", async () => {
    const supplierId = await supplier();
    const invoices = await Promise.all([invoice(supplierId, 40_000), invoice(supplierId, 35_000), invoice(supplierId, 25_000)]);
    await savePayment({ ...emptyPayment(supplierId), method: "bank", amount: 100_000, allocations: invoices.map((invoiceId) => ({ invoiceId, amount: dataAmount(invoiceId, invoices) })) });
    function dataAmount(id: string, ids: string[]) { return [40_000, 35_000, 25_000][ids.indexOf(id)]!; }
    const data = await readAllData();
    expect(data.paymentAllocations).toHaveLength(3);
    expect(data.invoices.map((item) => summarizeInvoice(item, data).status)).toEqual(["Achieved", "Achieved", "Achieved"]);
    await expect(savePayment({ ...emptyPayment(supplierId), amount: 1_000, allocations: [{ invoiceId: invoices[0]!, amount: 1_000 }] })).rejects.toThrow("available balance");
  });

  it("recalculates invoice balances when a payment is deleted", async () => {
    const supplierId = await supplier();
    const invoiceId = await invoice(supplierId, 50_000);
    const paymentId = await savePayment({ ...emptyPayment(supplierId), amount: 20_000, allocations: [{ invoiceId, amount: 20_000 }] });
    await deletePayment(paymentId);
    const data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 0, balance: 50_000, status: "Pending" });
  });
});

describe("Cheque settlement lifecycle", () => {
  it("passes and returns a cheque with automatic Rs. 60,000 balance restoration", async () => {
    const supplierId = await supplier();
    const invoiceId = await invoice(supplierId, 100_000);
    await savePayment({ ...emptyPayment(supplierId), amount: 40_000, allocations: [{ invoiceId, amount: 40_000 }] });
    await savePayment({
      ...emptyPayment(supplierId), method: "cheque", amount: 60_000,
      cheques: [{ type: "Own Cheque", dateGiven: "2026-11-15", chequeDate: "2026-12-10", number: "001245", description: "", chequeOf: "Commercial Bank", amount: 60_000, allocations: [{ invoiceId, amount: 60_000 }] }],
    });
    let data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 40_000, balance: 60_000, status: "Partial" });
    const chequeId = data.cheques[0]!.id;
    await updateChequeStatus(chequeId, "Passed");
    data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 100_000, balance: 0, status: "Achieved" });
    await updateChequeStatus(chequeId, "Returned");
    data = await readAllData();
    expect(summarizeInvoice(data.invoices[0]!, data)).toMatchObject({ paid: 40_000, balance: 60_000, status: "Partial" });
    expect(data.chequeStatusHistory).toHaveLength(3);
  });

  it("supports multiple cheques in one payment and never double-counts their allocations", async () => {
    const supplierId = await supplier();
    const first = await invoice(supplierId, 60_000);
    const second = await invoice(supplierId, 40_000);
    await savePayment({
      ...emptyPayment(supplierId), method: "cheque", amount: 100_000,
      cheques: [
        { type: "Own Cheque", dateGiven: "", chequeDate: "2026-12-01", number: "A", description: "", chequeOf: "BOC", amount: 60_000, allocations: [{ invoiceId: first, amount: 60_000 }] },
        { type: "Party Cheque", dateGiven: "", chequeDate: "2026-12-02", number: "B", description: "", chequeOf: "HNB", amount: 40_000, allocations: [{ invoiceId: second, amount: 40_000 }] },
      ],
    });
    let data = await readAllData();
    expect(data.cheques).toHaveLength(2);
    expect(new Set(data.cheques.map((cheque) => cheque.code)).size).toBe(2);
    expect(successfulPaymentTotal(data)).toBe(0);
    for (const cheque of data.cheques) await updateChequeStatus(cheque.id, "Passed");
    data = await readAllData();
    expect(successfulPaymentTotal(data)).toBe(100_000);
    expect(data.invoices.map((item) => summarizeInvoice(item, data).status)).toEqual(["Achieved", "Achieved"]);
  });
});

describe("Reports and backup", () => {
  it("filters every invoice by the requested date range and status", async () => {
    const supplierId = await supplier();
    await invoice(supplierId, 10_000, "2026-10-01");
    await invoice(supplierId, 20_000, "2026-11-01");
    const data = await readAllData();
    const result = selectReportInvoices(data, "invoices", { from: "2026-11-01", to: "2026-11-30", supplierId: "", method: "", invoiceStatus: "Pending", chequeStatus: "" });
    expect(result).toHaveLength(1);
    expect(result[0]!.amount).toBe(20_000);
  });

  it("round-trips a complete JSON backup and rejects corrupted relationships", async () => {
    const supplierId = await supplier();
    const invoiceId = await invoice(supplierId, 75_000);
    await savePayment({ ...emptyPayment(supplierId), amount: 25_000, allocations: [{ invoiceId, amount: 25_000 }] });
    await db.users.add({ id: "admin", username: "admin", displayName: "Administrator", passwordHash: "hash", salt: "salt", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    const json = await createBackupJson();
    await db.invoices.clear();
    expect((await readAllData()).invoices).toHaveLength(0);
    await restoreBackupJson(json);
    expect((await readAllData()).invoices[0]!.amount).toBe(75_000);
    const corrupted = JSON.parse(json) as { data: { invoices: { supplierId: string }[] } };
    corrupted.data.invoices[0]!.supplierId = "missing-supplier";
    expect(() => validateBackupJson(JSON.stringify(corrupted))).toThrow("Invoice integrity");
    const overAllocated = JSON.parse(json) as { data: { invoices: { amount: number }[] } };
    overAllocated.data.invoices[0]!.amount = 1;
    expect(() => validateBackupJson(JSON.stringify(overAllocated))).toThrow("Invoice allocations exceed an invoice balance");
  });
});
