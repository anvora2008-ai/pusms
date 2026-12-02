import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, Building2, ChevronRight, Database, LayoutDashboard, Menu, Moon, Settings, Sun, WifiOff, X } from "lucide-react";
import { useAppData } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { updateSetting } from "@/lib/services";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
const navigation = [{ label: "Dashboard", to: "/", icon: LayoutDashboard }, { label: "Suppliers", to: "/suppliers", icon: Building2 }, { label: "Analytics", to: "/analytics", icon: BarChart3 }] as const;
export function Brand() {
  return <div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"><Building2 className="h-6 w-6" /></div><div className="min-w-0"><p className="text-xl font-bold text-sidebar-foreground">PurMS</p><p className="text-[10px] text-sidebar-foreground/60">Purchasing Management System</p></div></div>;
}
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data } = useAppData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const dark = data.settings.find((s) => s.key === "theme")?.value === "dark";
  useEffect(() => { const update = () => setOnline(navigator.onLine); update(); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []);
  useEffect(() => setMobileOpen(false), [pathname]);
  async function toggleTheme() { try { await updateSetting("theme", dark ? "light" : "dark"); } catch { toast.error("Unable to save appearance."); } }
  const title = pathname === "/" ? "Dashboard" : pathname.startsWith("/suppliers/") ? "Supplier workspace" : pathname === "/suppliers" ? "Suppliers" : pathname === "/analytics" ? "Analytics" : "Workspace settings";
  return <div className="min-h-screen bg-background">
    {mobileOpen && <Button variant="ghost" aria-label="Close navigation" className="fixed inset-0 z-40 h-auto w-full rounded-none bg-foreground/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
    <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar transition-transform lg:translate-x-0", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
      <div className="flex h-24 items-center justify-between border-b border-sidebar-border px-5"><Brand /><Button size="icon" variant="ghost" className="text-sidebar-foreground lg:hidden" aria-label="Close menu" onClick={() => setMobileOpen(false)}><X /></Button></div>
      <nav aria-label="Main navigation" className="flex-1 space-y-2 px-3 py-7">{navigation.map((item) => { const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to); return <Button key={item.to} asChild variant="ghost" className={cn("h-12 w-full justify-start text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-foreground", active && "bg-sidebar-accent text-sidebar-foreground")}><Link to={item.to}><item.icon className={cn(active && "text-sidebar-primary")} /><span className="flex-1">{item.label}</span>{active && <ChevronRight />}</Link></Button>; })}</nav>
      <div className="space-y-3 border-t border-sidebar-border p-4"><Button asChild variant="ghost" className="w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"><Link to="/settings"><Settings />Settings & backup</Link></Button><div className="flex items-center gap-2 px-3 text-xs text-sidebar-foreground/50"><Database className="h-4 w-4" />Local workspace · {data.suppliers.length} suppliers</div><p className="px-3 text-[10px] text-sidebar-foreground/35">AMi Technologies</p></div>
    </aside>
    <div className="min-h-screen lg:pl-64"><header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8"><div className="flex min-w-0 items-center gap-3"><Button variant="outline" size="icon" className="shrink-0 lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu /></Button><div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted-foreground">PurMS</p></div></div><div className="flex items-center gap-3">{!online && <span className="flex items-center gap-1 text-xs text-warning-foreground"><WifiOff className="h-4 w-4" />Offline</span>}<span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><span className="h-2 w-2 rounded-full bg-success" />Stored on this device</span><Button variant="outline" size="icon" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"} onClick={toggleTheme}>{dark ? <Sun /> : <Moon />}</Button></div></header>
      <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main><footer className="flex flex-wrap justify-between gap-2 border-t border-border px-6 py-5 text-xs text-muted-foreground"><span>PurMS · Purchasing Management System</span><span>AMi Technologies</span></footer>
    </div>
  </div>;
}
