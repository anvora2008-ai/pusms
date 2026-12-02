import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/components/workspaces/payments";

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [
    { title: "Payments | PurMS" }, { name: "description", content: "Record cash, bank transfer and multi-cheque payments with multi-invoice allocations." },
    { property: "og:title", content: "Payment Management | PurMS" }, { property: "og:description", content: "Flexible local payment allocation with complete financial traceability." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: PaymentsPage,
});

