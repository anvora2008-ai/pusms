import Dexie from "dexie";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { readAllData, saveInvoice, savePayment, saveSupplier, toggleSupplierPin, updateChequeStatus } from "@/lib/services";
import { createBackupJson, restoreBackupJson, validateBackupJson } from "@/lib/backup";
import { emptyFilters, reportSupplierRows, reportTotals, scopeSupplierData, selectReportRecords } from "@/lib/report-data";
import { buildReportPDF } from "@/lib/reports";
import { shareReportFile } from "@/lib/share-report";
import { rangeForPreset } from "@/lib/date-range";
import type { PaymentDraft } from "@/types";

const addSupplier = (name = "Test Supplier") => saveSupplier({ name, phone: "0771234567", description: "Office supplies" });
const addInvoice = (supplierId: string, amount: number, purchaseDate = "2026-12-03") => saveInvoice({ supplierId, amount, purchaseDate, invoiceNumber: "", description: "" });
const payment = (supplierId: string): PaymentDraft => ({ supplierId, amount: 0, paymentDate: "2026-12-03", method: "cash", reference: "", description: "", location: "", allocations: [], cheques: [] });

beforeEach(async () => { await db.delete(); await db.open(); });
afterAll(() => db.close());

describe("PurMS supplier workspaces", () => {
  it("persists five ordered pins, rejects a sixth, and allows replacing an unpinned supplier", async () => {
    const ids: string[] = [];
    for (let index = 0; index < 6; index++) ids.push(await addSupplier(`Supplier ${index}`));
    for (const id of ids.slice(0, 5)) await toggleSupplierPin(id);
    const sixth = ids[5]; const first = ids[0];
    if (!sixth || !first) throw new Error("Missing suppliers");
    await expect(toggleSupplierPin(sixth)).rejects.toThrow("maximum of 5");
    db.close(); await db.open();
    const pinned = (await readAllData()).suppliers.filter(s => s.pinned).sort((a,b) => (a.pinnedOrder ?? 0) - (b.pinnedOrder ?? 0));
    expect(pinned.map(s => s.id)).toEqual(ids.slice(0, 5));
    expect(pinned.map(s => s.pinnedOrder)).toEqual([1, 2, 3, 4, 5]);
    await toggleSupplierPin(first); await toggleSupplierPin(sixth);
    expect((await readAllData()).suppliers.filter(s => s.pinned)).toHaveLength(5);
    expect((await db.suppliers.get(sixth))?.pinnedOrder).toBe(6);
  });

  it("keeps supplier edits and balances isolated and rejects another supplier's allocation", async () => {
    const first = await addSupplier("First"); const second = await addSupplier("Second");
    const firstInvoice = await addInvoice(first, 100_000); const secondInvoice = await addInvoice(second, 200_000);
    await saveSupplier({ id: first, name: "First updated", phone: "0779999999", description: "Updated" });
    await savePayment({ ...payment(first), amount: 40_000, allocations: [{ invoiceId: firstInvoice, amount: 40_000 }] });
    await expect(savePayment({ ...payment(first), amount: 1_000, allocations: [{ invoiceId: secondInvoice, amount: 1_000 }] })).rejects.toThrow("selected supplier");
    const scoped = scopeSupplierData(await readAllData(), first);
    expect(scoped.suppliers.map(s => s.name)).toEqual(["First updated"]);
    expect(scoped.invoices.map(i => i.id)).toEqual([firstInvoice]);
    expect(scoped.payments).toHaveLength(1);
    expect(scoped.paymentAllocations.map(a => a.invoiceId)).toEqual([firstInvoice]);
    expect(reportTotals(selectReportRecords(scoped, "combined", emptyFilters))).toMatchObject({ purchasing: 100_000, paid: 40_000, outstanding: 60_000 });
    await expect(saveInvoice({ id: firstInvoice, supplierId: second, amount: 100_000, purchaseDate: "2026-12-03", invoiceNumber: "", description: "" })).rejects.toThrow("cannot move");
    expect((await db.invoices.get(firstInvoice))?.supplierId).toBe(first);
  });

  it("migrates existing financial records without retaining the legacy accounts store", async () => {
    await db.delete();
    const legacy = new Dexie("ami-purchasing-local");
    legacy.version(1).stores({ users: "id, &username", suppliers: "id, &code, name", invoices: "id, &code, supplierId, purchaseDate, invoiceNumber", payments: "id, &code, supplierId, paymentDate, method", paymentAllocations: "id, paymentId, invoiceId, [paymentId+invoiceId]", cheques: "id, &code, paymentId, chequeDate, status", chequeAllocations: "id, chequeId, invoiceId, [chequeId+invoiceId]", chequeStatusHistory: "id, chequeId, changedAt", activityLogs: "id, createdAt, entity", settings: "&key" });
    await legacy.open();
    await legacy.table("users").add({ id: "old-account", username: "legacy" });
    await legacy.table("suppliers").add({ id: "existing", code: "SUP-001", name: "Existing Supplier", phone: "", description: "", createdAt: "2026-12-01", updatedAt: "2026-12-01" });
    await legacy.table("invoices").add({ id: "existing-invoice", code: "INV-0001", supplierId: "existing", amount: 125_000, purchaseDate: "2026-12-01", invoiceNumber: "", description: "", createdAt: "2026-12-01", updatedAt: "2026-12-01" });
    legacy.close(); await db.open();
    expect(db.tables.map(t => t.name)).not.toContain("users");
    expect((await db.invoices.get("existing-invoice"))?.amount).toBe(125_000);
    expect((await db.suppliers.get("existing"))?.pinned).toBe(false);
    expect(JSON.parse(await createBackupJson()).data).not.toHaveProperty("users");
  });
});

describe("PurMS filtered reports", () => {
  async function records() {
    const supplierId = await addSupplier(); const invoiceId = await addInvoice(supplierId, 100_000);
    await savePayment({ ...payment(supplierId), amount: 10_000, allocations: [{ invoiceId, amount: 10_000 }] });
    await savePayment({ ...payment(supplierId), method: "bank", amount: 20_000, allocations: [{ invoiceId, amount: 20_000 }] });
    await savePayment({ ...payment(supplierId), method: "cheque", cheques: [
      { type: "Own Cheque", dateGiven: "2026-12-03", chequeDate: "2026-12-04", number: "A", chequeOf: "BOC", amount: 30_000, description: "", allocations: [{ invoiceId, amount: 30_000 }] },
      { type: "Own Cheque", dateGiven: "2026-12-03", chequeDate: "2026-12-05", number: "B", chequeOf: "BOC", amount: 15_000, description: "", allocations: [{ invoiceId, amount: 15_000 }] },
      { type: "Party Cheque", dateGiven: "2026-12-03", chequeDate: "2026-12-06", number: "C", chequeOf: "HNB", amount: 25_000, description: "", allocations: [{ invoiceId, amount: 25_000 }] },
    ] });
    const cheques = (await readAllData()).cheques;
    const passed = cheques.find(c => c.number === "A"); const returned = cheques.find(c => c.number === "B");
    if (!passed || !returned) throw new Error("Missing cheques");
    await updateChequeStatus(passed.id, "Passed"); await updateChequeStatus(returned.id, "Returned");
    return readAllData();
  }
  it("calculates cash, bank, passed, returned, upcoming and outstanding without double counting", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
    try {
      const data = await records(); const totals = reportTotals(selectReportRecords(data, "combined", emptyFilters));
      expect(totals).toMatchObject({ purchasing: 100_000, recorded: 100_000, paid: 60_000, cash: 10_000, bank: 20_000, cheques: 70_000, passed: 30_000, returned: 15_000, pending: 25_000, upcoming: 25_000, outstanding: 40_000 });
      expect(reportSupplierRows(data, emptyFilters)[0]?.paid).toBe(60_000);
    } finally { vi.useRealTimers(); }
  });
  it("combines date, method and cheque status without including excluded batch siblings", async () => {
    const data = await records();
    const selected = selectReportRecords(data, "combined", { ...emptyFilters, from: "2026-12-05", to: "2026-12-05", method: "cheque", chequeStatus: "Returned" });
    expect(selected.cheques.map(c => c.number)).toEqual(["B"]);
    expect(selected.payments.map(p => p.amount)).toEqual([15_000]);
    expect(reportTotals(selected)).toMatchObject({ recorded: 15_000, paid: 0, returned: 15_000 });
    expect(selectReportRecords(data, "combined", { ...emptyFilters, method: "cash", chequeStatus: "Returned" }).payments).toHaveLength(0);
    expect(selectReportRecords(data, "combined", { ...emptyFilters, method: "bank", invoiceStatus: "Partial" }).payments.map(p => p.amount)).toEqual([20_000]);
  });
  it("exports the full filtered record set as a valid multipage PDF", async () => {
    const supplierId = await addSupplier();
    for (let i = 0; i < 40; i++) await addInvoice(supplierId, 1_000);
    const data = await readAllData();
    expect(selectReportRecords(data, "combined", emptyFilters).invoices).toHaveLength(40);
    const pdf = buildReportPDF(data, "combined", emptyFilters);
    expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
    const output = pdf.output();
    expect(output.startsWith("%PDF-")).toBe(true);
    for (const invoice of data.invoices) expect(output).toContain(invoice.code);
  });
  it("keeps existing records when restore integrity validation fails", async () => {
    const supplierId = await addSupplier(); await addInvoice(supplierId, 125_000);
    const backup = JSON.parse(await createBackupJson());
    backup.data.invoices[0].supplierId = "missing";
    await expect(restoreBackupJson(JSON.stringify(backup))).rejects.toThrow("Invoice integrity");
    expect((await readAllData()).invoices[0]?.amount).toBe(125_000);
    expect(() => validateBackupJson("not json")).toThrow("not valid JSON");
  });
});

describe("PurMS date ranges and honest sharing", () => {
  it("uses today, Monday-to-today, month-to-date, year-to-date, all time and custom dates", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 3, 12));
    try {
      expect(rangeForPreset("today")).toEqual({ from: "2026-12-03", to: "2026-12-03" });
      expect(rangeForPreset("week")).toEqual({ from: "2026-11-30", to: "2026-12-03" });
      expect(rangeForPreset("month")).toEqual({ from: "2026-12-01", to: "2026-12-03" });
      expect(rangeForPreset("year")).toEqual({ from: "2026-01-01", to: "2026-12-03" });
      expect(rangeForPreset("all")).toEqual({ from: "", to: "" });
      expect(rangeForPreset("custom", { from: "2026-10-01", to: "2026-10-31" })).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    } finally { vi.useRealTimers(); }
  });
  it("shares the actual PDF file only when supported and does not report cancellation as success", async () => {
    const file = new File(["%PDF-1.4"], "PurMS.pdf", { type: "application/pdf" });
    const share = vi.fn().mockResolvedValue(undefined);
    expect(await shareReportFile(file, "Summary", { share, canShare: () => true })).toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "PurMS Financial Report", text: "Summary", files: [file] });
    share.mockClear();
    expect(await shareReportFile(file, "Summary", { share, canShare: () => false })).toBe("fallback");
    expect(share).not.toHaveBeenCalled();
    expect(await shareReportFile(file, "Summary", {})).toBe("fallback");
    expect(await shareReportFile(file, "Summary", { canShare: () => true, share: async () => { const error = new Error("Cancelled"); error.name = "AbortError"; throw error; } })).toBe("cancelled");
  });
});