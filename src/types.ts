export type PaymentMethod = "cash" | "bank" | "cheque";
export type InvoiceStatus = "Pending" | "Partial" | "Achieved";
export type ChequeStatus = "Pending" | "Passed" | "Returned";
export type ChequeType = "Own Cheque" | "Party Cheque";

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  description: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  code: string;
  supplierId: string;
  purchaseDate: string;
  amount: number;
  invoiceNumber: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  code: string;
  supplierId: string;
  paymentDate: string;
  method: PaymentMethod;
  amount: number;
  description: string;
  reference: string;
  location: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  invoiceId: string;
  amount: number;
  createdAt: string;
}

export interface Cheque {
  id: string;
  code: string;
  paymentId: string;
  type: ChequeType;
  dateGiven: string;
  chequeDate: string;
  number: string;
  description: string;
  chequeOf: string;
  amount: number;
  status: ChequeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ChequeAllocation {
  id: string;
  chequeId: string;
  invoiceId: string;
  amount: number;
  createdAt: string;
}

export interface ChequeStatusHistory {
  id: string;
  chequeId: string;
  fromStatus: ChequeStatus | null;
  toStatus: ChequeStatus;
  changedAt: string;
  note: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

export interface Setting {
  key: string;
  value: string;
}

export interface AppData {
  users: AdminUser[];
  suppliers: Supplier[];
  invoices: Invoice[];
  payments: Payment[];
  paymentAllocations: PaymentAllocation[];
  cheques: Cheque[];
  chequeAllocations: ChequeAllocation[];
  chequeStatusHistory: ChequeStatusHistory[];
  activityLogs: ActivityLog[];
  settings: Setting[];
}

export interface AllocationDraft {
  id?: string;
  invoiceId: string;
  amount: number;
}

export interface ChequeDraft {
  id?: string;
  code?: string;
  status?: ChequeStatus;
  type: ChequeType;
  dateGiven: string;
  chequeDate: string;
  number: string;
  description: string;
  chequeOf: string;
  amount: number;
  allocations: AllocationDraft[];
}

export interface PaymentDraft {
  supplierId: string;
  paymentDate: string;
  method: PaymentMethod;
  amount: number;
  description: string;
  reference: string;
  location: string;
  allocations: AllocationDraft[];
  cheques: ChequeDraft[];
}

export interface InvoiceSummary extends Invoice {
  paid: number;
  reserved: number;
  balance: number;
  status: InvoiceStatus;
}

export interface DateRange {
  from: string;
  to: string;
}

export const EMPTY_DATA: AppData = {
  users: [],
  suppliers: [],
  invoices: [],
  payments: [],
  paymentAllocations: [],
  cheques: [],
  chequeAllocations: [],
  chequeStatusHistory: [],
  activityLogs: [],
  settings: [],
};
