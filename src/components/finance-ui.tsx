import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ChequeStatus, InvoiceStatus } from "@/types";

export function StatusBadge({ status }: { status: InvoiceStatus | ChequeStatus }) {
  const style = status === "Achieved" || status === "Passed"
    ? "bg-success/10 text-success border-success/20"
    : status === "Returned"
      ? "bg-destructive/10 text-destructive border-destructive/20"
      : "bg-warning/10 text-warning-foreground border-warning/25";
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", style)}>{status}</span>;
}

export function StatCard({ title, value, note, icon, tone = "primary" }: {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  tone?: "primary" | "success" | "warning" | "destructive";
}) {
  const toneClasses = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning-foreground",
    destructive: "bg-destructive/10 text-destructive",
  };
  return (
    <article className="rounded-xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-card-foreground">{value}</p>
        </div>
        <div className={cn("shrink-0 rounded-lg p-2.5", toneClasses[tone])}>{icon}</div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </article>
  );
}

export function Panel({ title, description, action, children, className }: { title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-soft", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div><h2 className="font-semibold text-card-foreground">{title}</h2>{description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
