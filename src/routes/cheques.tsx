import { createFileRoute } from "@tanstack/react-router";
import { ChequesPage } from "@/components/workspaces/cheques";

export const Route = createFileRoute("/cheques")({
  head: () => ({ meta: [
    { title: "Cheques | PurMS" }, { name: "description", content: "Track pending, passed and returned cheques with automatic invoice settlement reversal." },
    { property: "og:title", content: "Cheque Lifecycle | PurMS" }, { property: "og:description", content: "Complete local cheque tracking and settlement history." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ChequesPage,
});

