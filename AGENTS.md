<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## PurMS architecture

- Keep all financial records in the browser's Dexie/IndexedDB database; the product is explicitly local-only, so do not add cloud persistence or server APIs.
- Derive invoice settlement from allocations and cheque status rather than storing editable balances; financial mutations must remain atomic and write audit history.
- Keep PDF generation, image exports, and JSON backup/restore client-side so normal operation remains offline.

- Remove the legacy users store through a versioned Dexie migration while preserving the database name; this retains existing financial records without retaining accounts.
- Supplier routes use a scoped data provider and shared invoice/payment/cheque editors; this isolates each workspace without duplicating financial mutation logic.
- Analytics, PDFs and share summaries use one complete-record filtering model; this prevents totals from diverging across outputs.
- Backup export and integrity checks read a transactional snapshot; restore replaces records and appends its audit entry atomically so financial relationships cannot be exported midway through a mutation.
- Use one bundled bank catalogue and searchable selector; persist custom names in settings in the payment transaction so every bank field works offline and survives backup/restore.
