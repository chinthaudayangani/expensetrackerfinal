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

## Project rules

- Money math and validation live in pure functions in `src/lib/finance.ts` (tested in `finance.test.ts`); UI never computes totals itself — keeps rules in one testable place.
- App state (transactions + budget) is a localStorage-backed external store read via `useSyncExternalStore` in `src/lib/finance-store.ts`; server snapshot is empty so SSR never touches `window`.
- Bank-statement import parsing lives in pure `src/lib/statement-import.ts` (tested); the import page only reads the file (xlsx, loaded lazily in the browser) and saves via `importTransactions` — keeps parsing rules testable and the spreadsheet library out of SSR.
- Accounts use Lovable Cloud email/password authentication with username profiles; tracker pages live under `_authenticated` while auth and recovery stay public — preserves existing URLs behind one session gate.
