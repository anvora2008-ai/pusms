import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/components/workspaces/invoices";

export const Route = createFileRoute("/invoices")({
  head: () => ({ meta: [
    { title: "Purchasing & Invoices | PurMS" }, { name: "description", content: "Record, filter and reconcile AMi Technologies purchase invoices with automatic balance tracking." },
    { property: "og:title", content: "Purchasing & Invoices | PurMS" }, { property: "og:description", content: "Accurate invoice settlement from cash, bank transfers and cleared cheques." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: InvoicesPage,
});

