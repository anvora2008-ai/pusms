import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsWorkspace } from "@/components/analytics-workspace";
import { pageHead } from "@/lib/page-head";
export const Route=createFileRoute("/analytics")({head:()=>pageHead("Analytics", "Consolidated PurMS supplier analytics, combined filters and downloadable, shareable financial reports."),component:AnalyticsWorkspace});
