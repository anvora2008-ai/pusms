import { createFileRoute } from "@tanstack/react-router";
import { SupplierDirectory } from "@/components/supplier-directory";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/suppliers/")({ head: () => pageHead("Suppliers", "Search, sort, pin and manage PurMS suppliers with complete financial totals."), component: SupplierDirectory });
