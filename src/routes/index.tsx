import { createFileRoute } from "@tanstack/react-router";
import { SupplierDirectory } from "@/components/supplier-directory";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/")({ head: () => pageHead("Dashboard", "PurMS supplier dashboard with searching, five pinned suppliers and live purchasing balances."), component: Dashboard });
function Dashboard() { return <SupplierDirectory cards />; }
