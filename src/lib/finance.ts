import type {
  AppData,
  ChequeStatus,
  DateRange,
  Invoice,
  InvoiceStatus,
  InvoiceSummary,
  PaymentMethod,
} from "@/types";

export function formatLKR(value: number): string {
  return `Rs. ${new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 }).format(
    Number.isFinite(value) ? value : 0,
  )}`;
}

export function formatDate(value: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

export function formatDateTime(value: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function getInvoicePaid(invoiceId: string, data: AppData): number {
  const direct = data.paymentAllocations
    .filter((allocation) => allocation.invoiceId === invoiceId)
    .reduce((sum, allocation) => sum + allocation.amount, 0);
  const passedChequeIds = new Set(
    data.cheques.filter((cheque) => cheque.status === "Passed").map((cheque) => cheque.id),
  );
  const chequeTotal = data.chequeAllocations
    .filter(
      (allocation) => allocation.invoiceId === invoiceId && passedChequeIds.has(allocation.chequeId),
    )
    .reduce((sum, allocation) => sum + allocation.amount, 0);
  return direct + chequeTotal;
}

export function getInvoiceReserved(invoiceId: string, data: AppData): number {
  const direct = data.paymentAllocations
    .filter((allocation) => allocation.invoiceId === invoiceId)
    .reduce((sum, allocation) => sum + allocation.amount, 0);
  const activeChequeIds = new Set(
    data.cheques.filter((cheque) => cheque.status !== "Returned").map((cheque) => cheque.id),
  );
  const chequeTotal = data.chequeAllocations
    .filter(
      (allocation) => allocation.invoiceId === invoiceId && activeChequeIds.has(allocation.chequeId),
    )
    .reduce((sum, allocation) => sum + allocation.amount, 0);
  return direct + chequeTotal;
}

export function getInvoiceStatus(amount: number, paid: number): InvoiceStatus {
  if (paid >= amount && amount > 0) return "Achieved";
  if (paid > 0) return "Partial";
  return "Pending";
}

export function summarizeInvoice(invoice: Invoice, data: AppData): InvoiceSummary {
  const paid = getInvoicePaid(invoice.id, data);
  const reserved = getInvoiceReserved(invoice.id, data);
  return {
    ...invoice,
    paid,
    reserved,
    balance: Math.max(0, invoice.amount - paid),
    status: getInvoiceStatus(invoice.amount, paid),
  };
}

export function summarizeInvoices(data: AppData): InvoiceSummary[] {
  return data.invoices.map((invoice) => summarizeInvoice(invoice, data));
}

export function availableForAllocation(invoiceId: string, data: AppData): number {
  const invoice = data.invoices.find((item) => item.id === invoiceId);
  return invoice ? Math.max(0, invoice.amount - getInvoiceReserved(invoiceId, data)) : 0;
}

export function inDateRange(value: string, range: DateRange): boolean {
  return (!range.from || value >= range.from) && (!range.to || value <= range.to);
}

export function successfulPaymentTotal(data: AppData, range?: DateRange): number {
  const direct = data.payments
    .filter(
      (payment) =>
        payment.method !== "cheque" && (!range || inDateRange(payment.paymentDate, range)),
    )
    .reduce((sum, payment) => sum + payment.amount, 0);
  const passedPaymentIds = new Set(
    data.cheques
      .filter(
        (cheque) => cheque.status === "Passed" && (!range || inDateRange(cheque.chequeDate, range)),
      )
      .map((cheque) => cheque.paymentId),
  );
  const passed = data.cheques
    .filter(
      (cheque) =>
        passedPaymentIds.has(cheque.paymentId) &&
        cheque.status === "Passed" &&
        (!range || inDateRange(cheque.chequeDate, range)),
    )
    .reduce((sum, cheque) => sum + cheque.amount, 0);
  return direct + passed;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return method === "bank" ? "Bank Transfer" : method === "cheque" ? "Cheque" : "Cash";
}

export function methodTotal(data: AppData, method: PaymentMethod, range?: DateRange): number {
  if (method === "cheque") {
    return data.cheques
      .filter((cheque) => !range || inDateRange(cheque.chequeDate, range))
      .reduce((sum, cheque) => sum + cheque.amount, 0);
  }
  return data.payments
    .filter(
      (payment) =>
        payment.method === method && (!range || inDateRange(payment.paymentDate, range)),
    )
    .reduce((sum, payment) => sum + payment.amount, 0);
}

export function chequeStatusTotal(
  data: AppData,
  status: ChequeStatus,
  range?: DateRange,
): number {
  return data.cheques
    .filter(
      (cheque) => cheque.status === status && (!range || inDateRange(cheque.chequeDate, range)),
    )
    .reduce((sum, cheque) => sum + cheque.amount, 0);
}

export function monthKey(value: string): string {
  return value.slice(0, 7);
}

export function monthLabel(key: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", year: "2-digit" }).format(
    new Date(`${key}-01T00:00:00`),
  );
}

export function sumBy<T>(items: T[], key: (item: T) => string, value: (item: T) => number) {
  const result = new Map<string, number>();
  for (const item of items) result.set(key(item), (result.get(key(item)) ?? 0) + value(item));
  return [...result.entries()].map(([name, total]) => ({ name, total }));
}
