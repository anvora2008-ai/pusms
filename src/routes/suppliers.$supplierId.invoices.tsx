import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/components/workspaces/invoices";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/suppliers/$supplierId/invoices")({ head:()=>pageHead("Supplier Invoices", "Purchases and automatic invoice settlement for one PurMS supplier."),component:Page });
function Page(){ const {supplierId}=Route.useParams();return <InvoicesPage workspaceSupplierId={supplierId} />; }
