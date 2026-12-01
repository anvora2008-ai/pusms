import Dexie, { type Table } from "dexie";
import type {
  ActivityLog,
  AdminUser,
  Cheque,
  ChequeAllocation,
  ChequeStatusHistory,
  Invoice,
  Payment,
  PaymentAllocation,
  Setting,
  Supplier,
} from "@/types";

export class AMiDatabase extends Dexie {
  users!: Table<AdminUser, string>;
  suppliers!: Table<Supplier, string>;
  invoices!: Table<Invoice, string>;
  payments!: Table<Payment, string>;
  paymentAllocations!: Table<PaymentAllocation, string>;
  cheques!: Table<Cheque, string>;
  chequeAllocations!: Table<ChequeAllocation, string>;
  chequeStatusHistory!: Table<ChequeStatusHistory, string>;
  activityLogs!: Table<ActivityLog, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super("ami-purchasing-local");
    this.version(1).stores({
      users: "id, &username",
      suppliers: "id, &code, name",
      invoices: "id, &code, supplierId, purchaseDate, invoiceNumber",
      payments: "id, &code, supplierId, paymentDate, method",
      paymentAllocations: "id, paymentId, invoiceId, [paymentId+invoiceId]",
      cheques: "id, &code, paymentId, chequeDate, status",
      chequeAllocations: "id, chequeId, invoiceId, [chequeId+invoiceId]",
      chequeStatusHistory: "id, chequeId, changedAt",
      activityLogs: "id, createdAt, entity",
      settings: "&key",
    });
  }
}

export const db = new AMiDatabase();

export const databaseTables = [
  "users",
  "suppliers",
  "invoices",
  "payments",
  "paymentAllocations",
  "cheques",
  "chequeAllocations",
  "chequeStatusHistory",
  "activityLogs",
  "settings",
] as const;
