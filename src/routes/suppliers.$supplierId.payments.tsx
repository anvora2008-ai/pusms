import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/components/workspaces/payments";
import { ChequesPage } from "@/components/workspaces/cheques";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/suppliers/$supplierId/payments")({ head:()=>pageHead("Supplier Payments", "Supplier cash, bank transfer and multi-cheque payment allocations and status history."),component:Page });
function Page(){ const {supplierId}=Route.useParams();return <><PaymentsPage workspaceSupplierId={supplierId} /><div className="mt-8"><ChequesPage workspaceSupplierId={supplierId} /></div></>; }
