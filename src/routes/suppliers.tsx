import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/components/app-provider";
import { SupplierForm } from "@/components/forms/supplier-form";
import { ConfirmDialog, EmptyState, PageHeader, SearchBox, SortButton, TablePagination, inputClass } from "@/components/ui/composite";
import { Panel } from "@/components/finance-ui";
import { deleteSupplier } from "@/lib/services";
import { formatDate, formatLKR, summarizeInvoices } from "@/lib/finance";
import type { Supplier } from "@/types";

export const Route = createFileRoute("/suppliers")({
  head: () => ({ meta: [
    { title: "Suppliers | AMi Purchasing" }, { name: "description", content: "Manage AMi Technologies suppliers, invoices, payments and outstanding balances." },
    { property: "og:title", content: "Supplier Directory | AMi Purchasing" }, { property: "og:description", content: "Local supplier records with complete financial histories." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: SuppliersPage,
});

const PAGE_SIZE = 8;

function SuppliersPage() {
  const { data } = useAppData();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"name" | "balance" | "created">("name");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState<Supplier | null>(null);
  const summaries = useMemo(() => summarizeInvoices(data), [data]);

  const rows = useMemo(() => {
    const result = data.suppliers.filter((supplier) => `${supplier.name} ${supplier.code} ${supplier.phone} ${supplier.description}`.toLowerCase().includes(search.toLowerCase())).map((supplier) => ({
      ...supplier,
      balance: summaries.filter((invoice) => invoice.supplierId === supplier.id).reduce((sum, invoice) => sum + invoice.balance, 0),
      invoiceCount: data.invoices.filter((invoice) => invoice.supplierId === supplier.id).length,
      paymentCount: data.payments.filter((payment) => payment.supplierId === supplier.id).length,
    }));
    return result.sort((a, b) => {
      const comparison = sort === "name" ? a.name.localeCompare(b.name) : sort === "balance" ? a.balance - b.balance : a.createdAt.localeCompare(b.createdAt);
      return direction === "asc" ? comparison : -comparison;
    });
  }, [data, search, sort, direction, summaries]);
  useEffect(() => setPage(1), [search]);
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changeSort(next: typeof sort) {
    if (sort === next) setDirection(direction === "asc" ? "desc" : "asc");
    else { setSort(next); setDirection("asc"); }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try { await deleteSupplier(deleting.id); toast.success("Supplier deleted."); setDeleting(null); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete supplier."); setDeleting(null); }
  }

  return (
    <>
      <PageHeader title="Suppliers" description="A complete directory with live balances and traceable financial histories." actions={<button onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add supplier</button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Active suppliers</p><p className="mt-1 text-2xl font-bold">{data.suppliers.length}</p></div><div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Total outstanding</p><p className="mt-1 text-2xl font-bold text-financial">{formatLKR(rows.reduce((sum, row) => sum + row.balance, 0))}</p></div><div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">With open invoices</p><p className="mt-1 text-2xl font-bold">{rows.filter((row) => row.balance > 0).length}</p></div></div>
      <Panel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between"><SearchBox value={search} onChange={setSearch} placeholder="Search name, phone or ID…" /><select className={`${inputClass} sm:w-44`} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="name">Sort by name</option><option value="balance">Sort by balance</option><option value="created">Sort by created date</option></select></div>
        {visible.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-5 py-3"><SortButton label="Supplier" active={sort === "name"} direction={direction} onClick={() => changeSort("name")} /></th><th className="px-3 py-3 font-medium">Contact</th><th className="px-3 py-3 font-medium">Financial records</th><th className="px-3 py-3 text-right"><SortButton label="Outstanding" active={sort === "balance"} direction={direction} onClick={() => changeSort("balance")} /></th><th className="px-3 py-3"><SortButton label="Created" active={sort === "created"} direction={direction} onClick={() => changeSort("created")} /></th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-border">{visible.map((supplier) => <tr key={supplier.id} className="hover:bg-muted/35"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 font-bold text-primary">{supplier.name.slice(0, 1).toUpperCase()}</div><div><Link to="/suppliers/$supplierId" params={{ supplierId: supplier.id }} className="font-semibold hover:text-primary">{supplier.name}</Link><p className="mt-0.5 text-xs text-muted-foreground">{supplier.code}</p></div></div></td><td className="px-3 py-4 text-muted-foreground">{supplier.phone || "—"}</td><td className="px-3 py-4"><span className="text-xs">{supplier.invoiceCount} invoices · {supplier.paymentCount} payments</span></td><td className={`px-3 py-4 text-right font-bold text-financial ${supplier.balance > 0 ? "text-warning-foreground" : "text-success"}`}>{formatLKR(supplier.balance)}</td><td className="px-3 py-4 text-xs text-muted-foreground">{formatDate(supplier.createdAt.slice(0, 10))}</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><Link to="/suppliers/$supplierId" params={{ supplierId: supplier.id }} aria-label={`View ${supplier.name}`} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Eye className="h-4 w-4" /></Link><button aria-label={`Edit ${supplier.name}`} onClick={() => { setEditing(supplier); setFormOpen(true); }} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${supplier.name}`} onClick={() => setDeleting(supplier)} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div><TablePagination page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} /></> : <EmptyState icon={<Building2 className="h-7 w-7" />} title={search ? "No matching suppliers" : "No suppliers yet"} description={search ? "Try another name, phone number or supplier ID." : "Add your first supplier to start recording purchasing invoices."} action={!search ? <button onClick={() => setFormOpen(true)} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add supplier</button> : undefined} />}
      </Panel>
      <SupplierForm open={formOpen} onOpenChange={setFormOpen} supplier={editing} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title={`Delete ${deleting?.name ?? "supplier"}?`} description="This is only allowed when the supplier has no invoices or payments. Financial history is never removed through supplier deletion." onConfirm={confirmDelete} />
    </>
  );
}
