import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDate, formatLKR, inDateRange, paymentMethodLabel, summarizeInvoices } from "@/lib/finance";
import type { AppData, Cheque, InvoiceSummary, Payment } from "@/types";

export type ReportType = "invoices" | "payments" | "cheques" | "cash" | "bank" | "combined" | "outstanding" | "upcoming" | "passed" | "returned";

export interface ReportFilters {
  from: string;
  to: string;
  supplierId: string;
  method: string;
  invoiceStatus: string;
  chequeStatus: string;
}

export const reportTitles: Record<ReportType, string> = {
  invoices: "All Invoices Report",
  payments: "All Payments Report",
  cheques: "Cheque Payments Report",
  cash: "Cash Payments Report",
  bank: "Bank Transfer Report",
  combined: "Combined Invoice & Payment Report",
  outstanding: "Outstanding Invoices Report",
  upcoming: "Upcoming Cheques Report",
  passed: "Passed Cheques Report",
  returned: "Returned Cheques Report",
};

export function selectReportInvoices(data: AppData, type: ReportType, filters: ReportFilters): InvoiceSummary[] {
  return summarizeInvoices(data).filter((invoice) => {
    if (!inDateRange(invoice.purchaseDate, filters)) return false;
    if (filters.supplierId && invoice.supplierId !== filters.supplierId) return false;
    if (filters.invoiceStatus && invoice.status !== filters.invoiceStatus) return false;
    if (type === "outstanding" && invoice.balance <= 0) return false;
    if (filters.method) {
      const direct = data.paymentAllocations.some((allocation) => allocation.invoiceId === invoice.id && data.payments.find((payment) => payment.id === allocation.paymentId)?.method === filters.method);
      const cheque = data.chequeAllocations.some((allocation) => allocation.invoiceId === invoice.id && data.payments.find((payment) => payment.id === data.cheques.find((item) => item.id === allocation.chequeId)?.paymentId)?.method === filters.method);
      if (!direct && !cheque) return false;
    }
    return true;
  }).sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
}

export function selectReportPayments(data: AppData, type: ReportType, filters: ReportFilters): Payment[] {
  return data.payments.filter((payment) => {
    if (!inDateRange(payment.paymentDate, filters)) return false;
    if (filters.supplierId && payment.supplierId !== filters.supplierId) return false;
    if (type === "cash" && payment.method !== "cash") return false;
    if (type === "bank" && payment.method !== "bank") return false;
    if (type === "cheques" && payment.method !== "cheque") return false;
    if (filters.method && payment.method !== filters.method) return false;
    if (filters.chequeStatus && !data.cheques.some((cheque) => cheque.paymentId === payment.id && cheque.status === filters.chequeStatus)) return false;
    return true;
  }).sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
}

export function selectReportCheques(data: AppData, type: ReportType, filters: ReportFilters): Cheque[] {
  const today = new Date().toISOString().slice(0, 10);
  return data.cheques.filter((cheque) => {
    const payment = data.payments.find((item) => item.id === cheque.paymentId);
    if (!payment || !inDateRange(cheque.chequeDate, filters)) return false;
    if (filters.supplierId && payment.supplierId !== filters.supplierId) return false;
    if (filters.method && filters.method !== "cheque") return false;
    if (filters.chequeStatus && cheque.status !== filters.chequeStatus) return false;
    if (type === "upcoming" && (cheque.status !== "Pending" || cheque.chequeDate <= today)) return false;
    if (type === "passed" && cheque.status !== "Passed") return false;
    if (type === "returned" && cheque.status !== "Returned") return false;
    return true;
  }).sort((a, b) => a.chequeDate.localeCompare(b.chequeDate));
}

function supplierName(data: AppData, id: string) {
  return data.suppliers.find((supplier) => supplier.id === id)?.name ?? "Unknown supplier";
}

function paymentAllocated(data: AppData, payment: Payment) {
  const direct = data.paymentAllocations.filter((allocation) => allocation.paymentId === payment.id).reduce((sum, allocation) => sum + allocation.amount, 0);
  const ids = new Set(data.cheques.filter((cheque) => cheque.paymentId === payment.id).map((cheque) => cheque.id));
  return direct + data.chequeAllocations.filter((allocation) => ids.has(allocation.chequeId)).reduce((sum, allocation) => sum + allocation.amount, 0);
}

export function buildReportPDF(data: AppData, type: ReportType, filters: ReportFilters): jsPDF {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const invoices = selectReportInvoices(data, type, filters);
  const payments = selectReportPayments(data, type, filters);
  const cheques = selectReportCheques(data, type, filters);
  const title = reportTitles[type];
  const generated = new Date();
  const rangeLabel = filters.from || filters.to ? `${filters.from || "Beginning"} to ${filters.to || "Today"}` : "All recorded dates";
  const selectedSupplier = filters.supplierId ? supplierName(data, filters.supplierId) : "All suppliers";

  doc.setFillColor(19, 34, 56);
  doc.rect(0, 0, 297, 30, "F");
  doc.setFillColor(45, 113, 210);
  doc.roundedRect(12, 7, 16, 16, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("AMi", 20, 17, { align: "center" });
  doc.setFontSize(17);
  doc.text("AMi Technologies", 34, 13);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(title, 34, 21);
  doc.setFontSize(8);
  doc.text("PURCHASING & PAYMENT MANAGEMENT", 282, 13, { align: "right" });
  doc.text("LOCAL FINANCIAL REPORT", 282, 20, { align: "right" });
  doc.setTextColor(45, 55, 70);
  doc.setFontSize(9);
  doc.text(`Period: ${rangeLabel}`, 12, 39);
  doc.text(`Supplier: ${selectedSupplier}`, 12, 45);
  doc.text(`Generated: ${generated.toLocaleString("en-GB")}`, 282, 39, { align: "right" });
  if (filters.method || filters.invoiceStatus || filters.chequeStatus) {
    doc.text(`Filters: ${[filters.method && `Method ${paymentMethodLabel(filters.method as Payment["method"])}`, filters.invoiceStatus && `Invoice ${filters.invoiceStatus}`, filters.chequeStatus && `Cheque ${filters.chequeStatus}`].filter(Boolean).join(" · ")}`, 282, 45, { align: "right" });
  }

  let y = 53;
  const addInvoiceTable = (startY: number) => {
    autoTable(doc, {
      startY,
      head: [["Invoice", "Reference", "Supplier", "Purchase date", "Amount", "Paid", "Balance", "Status"]],
      body: invoices.map((invoice) => [invoice.code, invoice.invoiceNumber || "—", supplierName(data, invoice.supplierId), formatDate(invoice.purchaseDate), formatLKR(invoice.amount), formatLKR(invoice.paid), formatLKR(invoice.balance), invoice.status]),
      foot: [["TOTAL", "", `${invoices.length} invoices`, "", formatLKR(invoices.reduce((sum, invoice) => sum + invoice.amount, 0)), formatLKR(invoices.reduce((sum, invoice) => sum + invoice.paid, 0)), formatLKR(invoices.reduce((sum, invoice) => sum + invoice.balance, 0)), ""]],
      theme: "striped",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 75, 130], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [232, 239, 248], textColor: [19, 34, 56], fontStyle: "bold" },
      columnStyles: { 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
      margin: { left: 12, right: 12, bottom: 16 },
      didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(100, 110, 120); doc.text("AMi Technologies · Confidential local financial record", 12, 204); },
    });
    return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  };
  const addPaymentTable = (startY: number) => {
    autoTable(doc, {
      startY,
      head: [["Payment", "Supplier", "Payment date", "Method", "Reference", "Amount", "Allocated", "Unallocated"]],
      body: payments.map((payment) => { const allocated = paymentAllocated(data, payment); return [payment.code, supplierName(data, payment.supplierId), formatDate(payment.paymentDate), paymentMethodLabel(payment.method), payment.reference || "—", formatLKR(payment.amount), formatLKR(allocated), formatLKR(Math.max(0, payment.amount - allocated))]; }),
      foot: [["TOTAL", "", `${payments.length} payments`, "", "", formatLKR(payments.reduce((sum, payment) => sum + payment.amount, 0)), formatLKR(payments.reduce((sum, payment) => sum + paymentAllocated(data, payment), 0)), ""]],
      theme: "striped", styles: { font: "helvetica", fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 75, 130], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [232, 239, 248], textColor: [19, 34, 56], fontStyle: "bold" },
      columnStyles: { 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" } },
      margin: { left: 12, right: 12, bottom: 16 },
      didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(100, 110, 120); doc.text("AMi Technologies · Confidential local financial record", 12, 204); },
    });
    return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  };
  const addChequeTable = (startY: number) => {
    autoTable(doc, {
      startY,
      head: [["Cheque", "Payment", "Supplier", "Number", "Bank / party", "Cheque date", "Type", "Amount", "Status"]],
      body: cheques.map((cheque) => { const payment = data.payments.find((item) => item.id === cheque.paymentId); return [cheque.code, payment?.code ?? "—", supplierName(data, payment?.supplierId ?? ""), cheque.number || "—", cheque.chequeOf, formatDate(cheque.chequeDate), cheque.type, formatLKR(cheque.amount), cheque.status]; }),
      foot: [["TOTAL", "", `${cheques.length} cheques`, "", "", "", "", formatLKR(cheques.reduce((sum, cheque) => sum + cheque.amount, 0)), ""]],
      theme: "striped", styles: { font: "helvetica", fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [31, 75, 130], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [232, 239, 248], textColor: [19, 34, 56], fontStyle: "bold" },
      columnStyles: { 7: { halign: "right" } }, margin: { left: 12, right: 12, bottom: 16 },
      didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(100, 110, 120); doc.text("AMi Technologies · Confidential local financial record", 12, 204); },
    });
    return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  };

  if (type === "combined") {
    y = addInvoiceTable(y);
    if (y > 145) { doc.addPage(); y = 20; } else y += 12;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(19, 34, 56); doc.text("Payment records", 12, y); y += 5;
    y = addPaymentTable(y);
  } else if (["cheques", "upcoming", "passed", "returned"].includes(type)) {
    y = addChequeTable(y);
  } else if (["payments", "cash", "bank"].includes(type)) {
    y = addPaymentTable(y);
  } else {
    y = addInvoiceTable(y);
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page); doc.setFontSize(8); doc.setTextColor(100, 110, 120); doc.text(`Page ${page} of ${pageCount}`, 285, 204, { align: "right" });
  }
  return doc;
}

export function downloadReport(data: AppData, type: ReportType, filters: ReportFilters) {
  buildReportPDF(data, type, filters).save(`AMi-${type}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function printReport(data: AppData, type: ReportType, filters: ReportFilters) {
  const url = URL.createObjectURL(buildReportPDF(data, type, filters).output("blob"));
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.src = url;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => { URL.revokeObjectURL(url); frame.remove(); }, 60_000);
  };
  document.body.appendChild(frame);
}
