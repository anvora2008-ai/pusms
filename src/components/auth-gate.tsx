import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Database, LockKeyhole, ShieldCheck } from "lucide-react";
import { Outlet } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { AppShell, Brand } from "@/components/app-shell";
import { Field, inputClass } from "@/components/ui/composite";

function AuthScreen() {
  const { users, setup, login } = useAuth();
  const isSetup = users.length === 0;
  const [name, setName] = useState("Administrator");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (isSetup && password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (isSetup) await setup(name, username, password);
      else await login(username, password);
      toast.success(isSetup ? "Your local workspace is ready." : "Welcome back.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-sidebar p-12 lg:flex lg:flex-col lg:justify-between">
        <Brand />
        <div className="max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sidebar-border bg-sidebar-accent px-3 py-1.5 text-xs font-medium text-sidebar-foreground/70"><Database className="h-3.5 w-3.5 text-sidebar-primary" /> Private by design</div>
          <h1 className="text-5xl font-bold leading-[1.08] tracking-tight text-sidebar-foreground">Purchasing clarity.<br />Payment confidence.</h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-sidebar-foreground/60">A complete financial workspace for AMi Technologies — from supplier invoices to the final cleared cheque.</p>
          <div className="mt-10 grid gap-4 text-sm text-sidebar-foreground/75">
            {["Multi-invoice payment allocations", "Automatic cheque settlement tracking", "Local backups and professional reports"].map((item) => <div key={item} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-success/15 text-success"><Check className="h-3.5 w-3.5" /></span>{item}</div>)}
          </div>
        </div>
        <p className="text-xs text-sidebar-foreground/40">Your records never leave this device.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden"><Brand /></div>
          <div className="mb-8">
            <div className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="h-5 w-5" /></div>
            <h2 className="text-2xl font-bold tracking-tight">{isSetup ? "Set up your workspace" : "Welcome back"}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{isSetup ? "Create the single administrator account for this device. Your password is stored only as a secure hash." : "Sign in to your local AMi Purchasing workspace."}</p>
          </div>
          <form onSubmit={submit} className="grid gap-5">
            {isSetup && <Field label="Administrator name" required><input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></Field>}
            <Field label="Username" required><input className={inputClass} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" placeholder="e.g. admin" required /></Field>
            <Field label="Password" required hint={isSetup ? "At least 8 characters, including a letter and a number." : undefined}><input type="password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isSetup ? "new-password" : "current-password"} required /></Field>
            {isSetup && <Field label="Confirm password" required><input type="password" className={inputClass} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" required /></Field>}
            {error && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <button disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-60">{busy ? "Please wait…" : isSetup ? "Create local workspace" : "Sign in"}<ArrowRight className="h-4 w-4" /></button>
          </form>
          <div className="mt-8 flex items-start gap-2 rounded-lg bg-muted p-3 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" /> No cloud account is used. Keep your password and backup files in a safe place.</div>
        </div>
      </section>
    </div>
  );
}

export function AuthGate() {
  const { loading, currentUser } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center bg-background"><div className="text-center"><div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /><p className="text-sm text-muted-foreground">Opening your local workspace…</p></div></div>;
  if (!currentUser) return <AuthScreen />;
  return <AppShell><Outlet /></AppShell>;
}
