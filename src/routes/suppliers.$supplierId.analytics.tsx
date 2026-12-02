import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsWorkspace } from "@/components/analytics-workspace";
import { pageHead } from "@/lib/page-head";
export const Route=createFileRoute("/suppliers/$supplierId/analytics")({head:()=>pageHead("Supplier Analytics", "Filtered purchasing, payments, cheques and PDF sharing for an individual PurMS supplier."),component:Page});
function Page(){const {supplierId}=Route.useParams();return <AnalyticsWorkspace supplierId={supplierId} />;}
