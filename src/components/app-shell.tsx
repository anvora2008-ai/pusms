import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Building2,
  ChevronRight,
  CircleDollarSign,
  FileBarChart,
  FileText,
  LayoutDashboard,
  Landmark,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useAppData } from "@/components/app-provider";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard },
  { label: "Suppliers", to: "/suppliers", icon: Building2 },
  { label: "Purchasing / Invoices", to: "/invoices", icon: FileText },
  { label: "Payments", to: "/payments", icon: CircleDollarSign },
  { label: "Cheques", to: "/cheques", icon: Landmark },
  { label: "Analytics", to: "/analytics", icon: BarChart3 },
  { label: "Reports", to: "/reports", icon: FileBarChart },
  { label: "Settings", to: "/settings", icon: Settings },
] as const;

const pageTitles: Record<string, string> = {
  "/": "Financial overview",
  "/suppliers": "Supplier directory",
  "/invoices": "Purchasing & invoices",
  "/payments": "Payment management",
  "/cheques": "Cheque management",
  "/analytics": "Financial analytics",
  "/reports": "Report centre",
  "/settings": "Application settings",
};

export function Brand({ compact = false }: { compact?: boolean }) {
  const { data } = useAppData();
  const appName = data.settings.find((setting) => setting.key === "appName")?.value ?? "AMi Purchasing";
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sidebar-primary font-extrabold tracking-tight text-sidebar-primary-foreground">AMi</div>
      {!compact && <div><div className="font-bold tracking-tight text-sidebar-foreground">{appName}</div><div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-sidebar-foreground/55">Technologies</div></div>}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { currentUser, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-background">
      {mobileOpen && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-foreground/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar transition-transform lg:translate-x-0", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-20 items-center justify-between border-b border-sidebar-border px-5">
          <Brand />
          <button className="text-sidebar-foreground/70 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-5 pb-2 pt-5">
          <div className="flex items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
            <span className="h-2 w-2 rounded-full bg-success" /> Local workspace
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/40">Management</p>
          {navigation.map((item) => {
            const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            return (
              <Link key={item.to} to={item.to} className={cn("group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/65 transition hover:bg-sidebar-accent hover:text-sidebar-foreground", active && "bg-sidebar-accent text-sidebar-foreground shadow-inner")}>
                <item.icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-sidebar-primary")} />
                <span className="flex-1 truncate">{item.label}</span>
                {active && <ChevronRight className="h-3.5 w-3.5 text-sidebar-foreground/40" />}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-4">
          <div className="mb-3 flex items-center gap-3 px-1">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-foreground">{currentUser?.displayName.slice(0, 2).toUpperCase() ?? "AD"}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-sidebar-foreground">{currentUser?.displayName}</p><p className="truncate text-xs text-sidebar-foreground/45">Administrator</p></div>
          </div>
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-sidebar-foreground/55 hover:bg-sidebar-accent hover:text-sidebar-foreground"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-md border border-border p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
            <div><h2 className="text-sm font-semibold text-foreground">{pageTitles[pathname] ?? "Supplier profile"}</h2><p className="hidden text-xs text-muted-foreground sm:block">Local financial control centre</p></div>
          </div>
          <div className="flex items-center gap-3">
            {!online && <span className="flex items-center gap-1.5 rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-warning-foreground"><WifiOff className="h-3.5 w-3.5" /> Offline · data available</span>}
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex"><ShieldCheck className="h-4 w-4 text-success" /> Stored on this device</span>
            <Link to="/payments" className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"><Plus className="h-4 w-4" /><span className="hidden sm:inline">New payment</span></Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main>
        <footer className="flex flex-col gap-1 border-t border-border px-6 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8"><span>AMi Technologies · Purchasing & Payment Management</span><span>Private, local and offline-ready</span></footer>
      </div>
    </div>
  );
}
