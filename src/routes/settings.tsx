import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Database, Download, HardDrive, Info, LockKeyhole, RotateCcw, Save, Settings2, ShieldCheck, Upload, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/components/app-provider";
import { ConfirmDialog, Field, PageHeader, inputClass } from "@/components/ui/composite";
import { Panel } from "@/components/finance-ui";
import { createBackupJson, downloadTextFile, restoreBackupJson, validateBackupJson, verifyLocalDatabase } from "@/lib/backup";
import { updateSetting } from "@/lib/services";
import { formatDateTime } from "@/lib/finance";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [
    { title: "Settings & Backup | PurMS" }, { name: "description", content: "Manage appearance, local storage, JSON backups and database restore." },
    { property: "og:title", content: "Local Settings & Backup | PurMS" }, { property: "og:description", content: "Secure local application settings and complete data portability." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data } = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [appName, setAppName] = useState("PurMS");
  const [busy, setBusy] = useState(false);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{ name: string; text: string } | null>(null);
  const theme = data.settings.find((setting) => setting.key === "theme")?.value ?? "light";
  const lastBackup = data.settings.find((setting) => setting.key === "lastBackupAt")?.value;
  const recordCount = data.suppliers.length + data.invoices.length + data.payments.length + data.cheques.length;

  useEffect(() => { setAppName(data.settings.find((setting) => setting.key === "appName")?.value ?? "PurMS"); }, [data.settings]);
  useEffect(() => {
    void navigator.storage?.estimate().then((estimate) => setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }));
  }, [data]);

  async function saveAppName(event: FormEvent) {
    event.preventDefault(); setBusy(true);
    try { await updateSetting("appName", appName.trim() || "PurMS"); toast.success("Application details updated."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to save settings."); }
    finally { setBusy(false); }
  }
  async function backup() {
    setBusy(true);
    try { const json = await createBackupJson(); downloadTextFile(json, `PurMS-backup-${new Date().toISOString().slice(0, 10)}.json`); toast.success("Complete local backup downloaded."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Backup failed."); }
    finally { setBusy(false); }
  }
  async function selectFile(file?: File) {
    if (!file) return;
    try { const text = await file.text(); validateBackupJson(text); setPendingRestore({ name: file.name, text }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Invalid backup file."); }
    if (fileRef.current) fileRef.current.value = "";
  }
  async function restore() {
    if (!pendingRestore) return;
    setBusy(true);
    try { await restoreBackupJson(pendingRestore.text); toast.success("Backup restored successfully. All records were replaced atomically."); setPendingRestore(null); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Restore failed. Your previous data was kept."); }
    finally { setBusy(false); }
  }
  async function requestPersistence() {
    if (!navigator.storage?.persist) { toast.error("Persistent storage is not supported by this browser."); return; }
    const granted = await navigator.storage.persist();
    toast[granted ? "success" : "info"](granted ? "Browser storage protection enabled." : "The browser did not grant persistent storage. Regular backups are recommended.");
  }
  async function checkIntegrity() {
    setBusy(true);
    try { await verifyLocalDatabase(); toast.success("Integrity check passed. Records, relationships and allocations are valid."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Integrity check failed."); }
    finally { setBusy(false); }
  }
  async function setTheme(value: string) {
    try { await updateSetting("theme", value); }
    catch { toast.error("Unable to save appearance."); }
  }

  return (
    <>
      <PageHeader title="Settings" description="Manage local storage, appearance and backups." />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="grid gap-5">
          <Panel title="Application settings" description="Local workspace preferences">
            <form onSubmit={saveAppName} className="grid gap-4 p-5"><Field label="Application name" required><div className="relative"><Settings2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input className={`${inputClass} pl-9`} value={appName} onChange={(event) => setAppName(event.target.value)} required /></div></Field><Button disabled={busy} className="inline-flex w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"><Save className="h-4 w-4" /> Save settings</Button></form>
          </Panel>
          <Panel title="Appearance & currency" description="Preferences apply immediately on this device">
            <div className="grid gap-4 p-5 sm:grid-cols-2"><Field label="Theme"><div className="grid grid-cols-2 gap-2">{(["light", "dark"] as const).map((item) => <Button variant="outline" aria-pressed={theme === item} key={item} onClick={() => void setTheme(item)} className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm font-semibold capitalize ${theme === item ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"}`}>{theme === item && <Check className="h-4 w-4" />}{item}</Button>)}</div></Field><Field label="Currency display"><div className="flex h-10 items-center rounded-md border border-border bg-muted px-3 text-sm font-semibold">LKR · Sri Lankan Rupee</div><p className="text-xs font-normal text-muted-foreground">Example: Rs. 125,000</p></Field></div>
          </Panel>
        </div>
        <div className="grid gap-5">
          <Panel title="Local database backup" description="Your complete database in one portable JSON file">
            <div className="p-5"><div className="mb-5 flex items-start gap-3 rounded-lg bg-success/10 p-4"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" /><div><p className="text-sm font-semibold text-success">Nothing is uploaded</p><p className="mt-1 text-xs leading-5 text-muted-foreground">The backup is generated in your browser and downloaded directly to your device. It includes all suppliers, financial records and settings.</p></div></div><div className="mb-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Financial records</p><p className="mt-1 font-bold">{recordCount}</p></div><div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Last backup</p><p className="mt-1 text-xs font-semibold">{lastBackup ? formatDateTime(lastBackup) : "Never"}</p></div></div><Button disabled={busy} onClick={backup} className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"><Download className="h-4 w-4" /> Create & download backup</Button><div className="my-5 border-t border-border" /><input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void selectFile(event.target.files?.[0])} /><Button disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-60"><Upload className="h-4 w-4" /> Restore from JSON backup</Button><p className="mt-3 text-xs leading-5 text-muted-foreground">Restore validates every table and relationship before replacing data. The operation is atomic: a failure leaves the previous database unchanged.</p></div>
          </Panel>
          <Panel title="Storage information" description="Browser-native offline database">
            <div className="grid gap-4 p-5"><div className="flex items-start gap-3"><div className="rounded-lg bg-primary/10 p-2.5 text-primary"><Database className="h-5 w-5" /></div><div><p className="text-sm font-semibold">IndexedDB · ami-purchasing-local</p><p className="mt-1 break-all text-xs text-muted-foreground">Stored inside this browser profile on this device</p></div></div><div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground"><span className="font-semibold text-foreground">{storage ? `${(storage.usage / 1024 / 1024).toFixed(2)} MB used` : "Calculating storage…"}</span>{storage?.quota ? ` of ${(storage.quota / 1024 / 1024 / 1024).toFixed(1)} GB available quota` : ""}</div><Button onClick={requestPersistence} className="inline-flex w-fit items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><HardDrive className="h-4 w-4" /> Request persistent storage</Button></div>
          </Panel>
          <Button variant="outline" disabled={busy} onClick={() => void checkIntegrity()}><ShieldCheck />Verify database integrity</Button>
          <Panel title="Application information" description="AMi Technologies local finance system"><div className="grid grid-cols-2 gap-4 p-5 text-sm"><div><p className="text-xs text-muted-foreground">Version</p><p className="mt-1 font-semibold">1.0.0</p></div><div><p className="text-xs text-muted-foreground">Architecture</p><p className="mt-1 font-semibold">Offline-first local web app</p></div><div><p className="text-xs text-muted-foreground">Cloud connection</p><p className="mt-1 font-semibold text-success">None</p></div><div><p className="text-xs text-muted-foreground">Audit entries</p><p className="mt-1 font-semibold">{data.activityLogs.length}</p></div></div></Panel>
        </div>
      </div>
      <div className="mt-5"><Panel title="Recent activity" description="Latest financial and administrative audit entries"><div className="divide-y divide-border">{data.activityLogs.length ? [...data.activityLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12).map((log) => <div key={log.id} className="flex items-start gap-3 px-5 py-3"><div className="mt-1 rounded-md bg-primary/10 p-1.5 text-primary">{log.action === "Deleted" ? <RotateCcw className="h-3.5 w-3.5" /> : log.action === "Status changed" ? <Info className="h-3.5 w-3.5" /> : <LockKeyhole className="h-3.5 w-3.5" />}</div><div className="min-w-0 flex-1"><p className="text-sm">{log.detail}</p><p className="mt-1 text-xs text-muted-foreground">{log.action} · {log.entity} · {formatDateTime(log.createdAt)}</p></div></div>) : <div className="p-8 text-center text-sm text-muted-foreground"><UserRound className="mx-auto mb-2 h-6 w-6" />Activity will appear as you create and update records.</div>}</div></Panel></div>
      <ConfirmDialog open={Boolean(pendingRestore)} onOpenChange={(open) => !open && setPendingRestore(null)} title="Replace all current data?" description={`Restore “${pendingRestore?.name ?? "backup"}”? Every current record in this browser will be replaced. Download a backup first if you may need the current data. Restoration stops safely if validation or writing fails.`} confirmLabel={busy ? "Restoring…" : "Restore backup"} onConfirm={restore} />
    </>
  );
}
