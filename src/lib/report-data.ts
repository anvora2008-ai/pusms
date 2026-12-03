import { inDateRange, summarizeInvoices } from "@/lib/finance";
import type { AppData, Cheque, InvoiceSummary, Payment } from "@/types";

export interface ReportFilters { from: string; to: string; supplierId: string; method: string; invoiceStatus: string; chequeStatus: string }
export type ReportType = "invoices" | "payments" | "cheques" | "cash" | "bank" | "combined" | "outstanding" | "upcoming" | "passed" | "returned";
export const emptyFilters: ReportFilters = { from: "", to: "", supplierId: "", method: "", invoiceStatus: "", chequeStatus: "" };

export function selectReportRecords(data: AppData, type: ReportType, filters: ReportFilters) {
  const method = filters.method || (type === "cash" ? "cash" : type === "bank" ? "bank" : ["cheques", "passed", "returned", "upcoming"].includes(type) ? "cheque" : "");
  const status = filters.chequeStatus || (type === "passed" ? "Passed" : type === "returned" ? "Returned" : type === "upcoming" ? "Pending" : "");
  const today = new Date().toISOString().slice(0, 10);
  const supplierPayments = data.payments.filter((p) => !filters.supplierId || p.supplierId === filters.supplierId);
  const supplierPaymentIds = new Set(supplierPayments.map((p) => p.id));
  let cheques = data.cheques.filter((c) => supplierPaymentIds.has(c.paymentId) && inDateRange(c.chequeDate, filters) && (!method || method === "cheque") && (!status || c.status === status) && (type !== "upcoming" || c.chequeDate >= today));
  let payments = supplierPayments.filter((p) => (!method || p.method === method) && (p.method === "cheque" ? cheques.some((c) => c.paymentId === p.id) : !status && inDateRange(p.paymentDate, filters)));
  let invoices = summarizeInvoices(data).filter((i) => (!filters.supplierId || i.supplierId === filters.supplierId) && inDateRange(i.purchaseDate, filters) && (!filters.invoiceStatus || i.status === filters.invoiceStatus) && (type !== "outstanding" || i.balance > 0));
  if (filters.invoiceStatus) {
    const ids = new Set(invoices.map((i) => i.id));
    cheques = cheques.filter((c) => data.chequeAllocations.some((a) => a.chequeId === c.id && ids.has(a.invoiceId)));
    payments = payments.filter((p) => p.method === "cheque" ? cheques.some((c) => c.paymentId === p.id) : data.paymentAllocations.some((a) => a.paymentId === p.id && ids.has(a.invoiceId)));
  }
  if (method || status) {
    const pids = new Set(payments.filter((p) => p.method !== "cheque").map((p) => p.id));
    const cids = new Set(cheques.map((c) => c.id));
    invoices = invoices.filter((i) => data.paymentAllocations.some((a) => a.invoiceId === i.id && pids.has(a.paymentId)) || data.chequeAllocations.some((a) => a.invoiceId === i.id && cids.has(a.chequeId)));
  }
  // A filtered cheque batch displays only the selected cheque value, not its excluded siblings.
  payments = payments.map((p) => p.method === "cheque" ? { ...p, amount: cheques.filter((c) => c.paymentId === p.id).reduce((s, c) => s + c.amount, 0) } : p);
  return { invoices: invoices.sort((a,b) => a.purchaseDate.localeCompare(b.purchaseDate)), payments: payments.sort((a,b) => a.paymentDate.localeCompare(b.paymentDate)), cheques: cheques.sort((a,b) => a.chequeDate.localeCompare(b.chequeDate)) };
}
export function selectReportInvoices(data: AppData, type: ReportType, filters: ReportFilters): InvoiceSummary[] { return selectReportRecords(data, type, filters).invoices; }
export function selectReportPayments(data: AppData, type: ReportType, filters: ReportFilters): Payment[] { return selectReportRecords(data, type, filters).payments; }
export function selectReportCheques(data: AppData, type: ReportType, filters: ReportFilters): Cheque[] { return selectReportRecords(data, type, filters).cheques; }

export function reportTotals(records: ReturnType<typeof selectReportRecords>) {
  const { invoices, payments, cheques } = records;
  const sum = (items: { amount: number }[]) => items.reduce((s, i) => s + i.amount, 0);
  const cash = sum(payments.filter((p) => p.method === "cash"));
  const bank = sum(payments.filter((p) => p.method === "bank"));
  const passed = sum(cheques.filter((c) => c.status === "Passed"));
  const returned = sum(cheques.filter((c) => c.status === "Returned"));
  const pending = sum(cheques.filter((c) => c.status === "Pending"));
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = sum(cheques.filter((c) => c.status === "Pending" && c.chequeDate >= today));
  return { purchasing: sum(invoices), recorded: sum(payments), paid: cash + bank + passed, cash, bank, cheques: sum(cheques), passed, returned, pending, upcoming, outstanding: invoices.reduce((s, i) => s + i.balance, 0), allocated: invoices.reduce((s, i) => s + i.paid, 0) };
}
export function reportSupplierRows(data: AppData, filters: ReportFilters) {
  return data.suppliers.filter((s) => !filters.supplierId || s.id === filters.supplierId).map((supplier) => {
    const records = selectReportRecords(data, "combined", { ...filters, supplierId: supplier.id });
    return { supplier, invoiceCount: records.invoices.length, ...reportTotals(records) };
  });
}
export function scopeSupplierData(data: AppData, supplierId: string): AppData {
  const payments = data.payments.filter((p) => p.supplierId === supplierId);
  const invoices = data.invoices.filter((i) => i.supplierId === supplierId);
  const pids = new Set(payments.map((p) => p.id));
  const iids = new Set(invoices.map((i) => i.id));
  const cheques = data.cheques.filter((c) => pids.has(c.paymentId));
  const cids = new Set(cheques.map((c) => c.id));
  return { ...data, suppliers: data.suppliers.filter((s) => s.id === supplierId), invoices, payments, cheques, paymentAllocations: data.paymentAllocations.filter((a) => pids.has(a.paymentId) && iids.has(a.invoiceId)), chequeAllocations: data.chequeAllocations.filter((a) => cids.has(a.chequeId) && iids.has(a.invoiceId)), chequeStatusHistory: data.chequeStatusHistory.filter((h) => cids.has(h.chequeId)) };
}
