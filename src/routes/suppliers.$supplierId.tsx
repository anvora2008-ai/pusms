import { useState } from "react";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Pencil, Phone } from "lucide-react";
import { useAppData, SupplierDataProvider } from "@/components/app-provider";
import { SupplierForm } from "@/components/forms/supplier-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/composite";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/suppliers/$supplierId")({ head: () => pageHead("Supplier Workspace", "PurMS supplier purchasing, payments, cheque management and financial reports."), component: SupplierWorkspace });
function SupplierWorkspace() {
  const { supplierId } = Route.useParams();
  const { data, loading } = useAppData();
  const pathname = useRouterState({select:s=>s.location.pathname});
  const [editOpen,setEditOpen]=useState(false);
  const supplier=data.suppliers.find(s=>s.id===supplierId);
  if (loading) return <p className="py-16 text-center text-muted-foreground">Opening supplier…</p>;
  if (!supplier) return <EmptyState title="Supplier not found" description="This supplier may have been removed." action={<Button asChild variant="outline"><Link to="/suppliers">Back to suppliers</Link></Button>} />;
  const links=[{label:"Overview",to:"/suppliers/$supplierId"},{label:"Purchasing / Invoices",to:"/suppliers/$supplierId/invoices"},{label:"Payments",to:"/suppliers/$supplierId/payments"},{label:"Analytics",to:"/suppliers/$supplierId/analytics"}] as const;
  return <><Button asChild variant="link" className="mb-3 px-0"><Link to="/suppliers"><ArrowLeft />Back to suppliers</Link></Button><div className="mb-5 flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><p className="mb-1 text-xs text-muted-foreground">{supplier.code}</p><h1 className="break-words text-3xl font-bold">{supplier.name}</h1><p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Phone className="h-4 w-4" />{supplier.phone || "No phone number"}</p><p className="mt-2 max-w-2xl break-words text-sm text-muted-foreground">{supplier.description || "—"}</p></div><Button variant="outline" onClick={()=>setEditOpen(true)}><Pencil />Edit supplier</Button></div><nav aria-label="Supplier navigation" className="mb-6 flex gap-2 overflow-x-auto border-b border-border pb-3">{links.map(l=><Button key={l.to} asChild variant={pathname.replace(/\/$/,"")===l.to.replace("$supplierId",supplierId)?"secondary":"ghost"} className="shrink-0"><Link to={l.to} params={{supplierId}}>{l.label}</Link></Button>)}</nav><SupplierDataProvider supplierId={supplierId}><Outlet /></SupplierDataProvider><SupplierForm open={editOpen} onOpenChange={setEditOpen} supplier={supplier} /></>;
}
