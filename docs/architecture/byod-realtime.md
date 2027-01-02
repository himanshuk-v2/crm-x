# CRM-X shared BYOD + realtime architecture

## Goal

One shared CRM-X web application. Each workspace owns and connects its own Supabase project. CRM-X's central platform stores identity/workspace routing metadata only; customer CRM records remain in the customer's project.

## Target topology

- Shared Next.js application on Vercel.
- Central control plane: account identity, workspace slug, membership/routing metadata and the tenant project's public URL/publishable key. No CRM contacts, companies, deals, tasks, notes or audit records.
- One customer-owned Supabase project per workspace.
- Tenant Supabase Auth authenticates workspace users. Tenant RLS protects the workspace data.
- CRM-X resolves the active workspace, creates a tenant Supabase client and subscribes to that tenant's realtime changes.
- GitHub contains application code, migrations and documentation only. Vercel deploys code changes, not CRM record changes.

## Important authentication choice

A Supabase project only accepts its own Auth users by default. To keep tenant RLS and browser Realtime straightforward, the first implementation authenticates users against the workspace's own Supabase Auth. A later central workspace directory resolves a workspace slug to its public project URL and publishable key. The directory must not contain service-role keys.

This deliberately avoids putting a tenant service-role key in the browser or relying on an insecure shared database password. A user who belongs to multiple workspaces may initially have a separate tenant identity in each workspace.

## Tenant schema v1

The initial migration creates:

- `crm_workspace_members`: tenant Supabase Auth user IDs and workspace roles.
- `crm_workspace_state`: a singleton JSONB snapshot preserving the existing CRM-X DB shape.
- RLS policies requiring an authenticated workspace member.
- `crm_claim_workspace_owner()`: lets the first authenticated user claim an empty workspace.
- Realtime publication for the state table.

The snapshot is a compatibility bridge so the existing large client UI can be migrated without rewriting every screen at once. It includes a revision number intended for optimistic concurrency; the API must enforce compare-and-swap updates before this is considered multi-user safe. It is not the final normalized schema: once the application is stable, high-volume entities and attachments can be split into relational tables and Supabase Storage.

## Why keep a snapshot first?

The current CRM-X client holds one typed workspace object and saves it through a single `PUT /api/crm-data`. A JSONB snapshot lets us replace the GitHub transport first, preserve full-backup compatibility and add realtime with a small, testable change surface. It also avoids a risky simultaneous rewrite of every page. We must add revision checks so two devices cannot silently overwrite one another.

## Realtime behaviour

1. A client loads the current tenant snapshot and revision.
2. A local edit updates the UI optimistically and saves the snapshot with the expected revision.
3. The database increments the revision and records the authenticated editor.
4. Other devices subscribed to `crm_workspace_state` receive the row change and update their in-memory state without reloading the page.
5. The originating device ignores its own already-applied revision.
6. If a save uses a stale revision, CRM-X reports a conflict and reloads/reconciles rather than silently overwriting newer data.
7. On reconnect, the client fetches the latest snapshot before resuming live updates.

## Security rules

- Never put a Supabase secret/service-role key in client code, localStorage, IndexedDB, GitHub or public environment variables.
- Publishable/anon keys are public identifiers, not authorization. RLS is mandatory.
- All tenant tables must enforce membership through RLS.
- Workspace selection must be resolved from an authenticated membership, not trusted from an arbitrary client-supplied workspace ID.
- Never reuse a Supabase client between different tenant projects.
- Validate the configured project URL and use HTTPS.
- Tenant users and roles live in the tenant project's Supabase Auth and membership table.
- The first-owner claim is only permitted while the membership table is empty.
- The bootstrap migration currently grants the same snapshot read/write access to every authenticated workspace member. Role-specific restrictions and invitation flows must be implemented before enabling untrusted multi-user access.

## Migration plan

1. Keep the current GitHub-backed production version untouched while the database branch is built.
2. Apply the tenant SQL migration to a new Supabase project.
3. Add a setup/connection flow and authenticate against that project.
4. Read the existing Markdown snapshot from GitHub once, import it into the tenant database, verify record counts and relationships, and retain the original files as a rollback backup.
5. Switch CRM-X reads/writes to Supabase and add realtime subscriptions.
6. Verify desktop/mobile updates, conflict handling, backups and every existing module.
7. Only after verification, remove GitHub data persistence and its API token requirements. Do not delete historical Markdown data until the owner confirms the migration is backed up.
8. Add the central workspace directory and multi-workspace onboarding, then test two independent tenant projects and users.

## Current repository findings

- `app/api/crm-data/route.ts` reads and writes Markdown data through GitHub's API.
- `components/crm-app.tsx` keeps a whole-workspace in-memory snapshot and uses IndexedDB for pending recovery before sending it to GitHub.
- The current workspace snapshot includes pipelines, deals, companies, company notes, deal notes, contacts, contact tags, products, tasks, workspace users, audit logs and appearance settings.
- The current attachment model includes data URLs inside notes; large attachments should move to tenant-owned Supabase Storage before production use.
- The existing `/api/favicon` route is also GitHub-backed and needs to move to tenant storage or a tenant-controlled asset URL.
- No production data files are deleted by this architecture work.

## Test acceptance criteria

- Adding/editing a record does not create a GitHub commit or Vercel deployment.
- Desktop and mobile show updates without manual refresh.
- Two simultaneous edits do not silently erase each other.
- A user cannot read or modify another tenant's records.
- The original CRM-X modules, backup export/import and workspace settings continue to work.
- A disconnected device catches up after reconnecting.


## Mandatory local-folder storage (implementation milestone)

CRM-X now requires every browser user to select a local data folder before entering the workspace. The browser folder handle is persisted in IndexedDB and permission is checked again on focus/visibility changes. If access is unavailable or a write fails, the application returns to the locked onboarding/reconnection screen.

The initial local storage adapter is implemented in `lib/local-folder-storage.ts`. It writes a complete readable `workspace.json` snapshot plus per-record JSON files into:

- `Pipelines/` (including `Deals/`)
- `Contacts/`
- `Companies/`
- `Products/`
- `Activities/Tasks/`
- `All Logs/`
- `Settings/`
- `Attachments/` (reserved for attachment extraction)

The local folder is currently the active operational data store in this branch. The database adapter and bidirectional database/local-file synchronization remain subsequent work; this milestone does not yet claim database mode is complete. Existing attachment payloads are still embedded in their CRM records, and moving binary files into `Attachments/` with relative references remains outstanding.

Direct folder access uses the File System Access API and therefore requires a supported secure browser context (currently intended for Chrome/Edge desktop). The application deliberately stays locked where this API is unavailable rather than silently falling back to browser-only storage.
