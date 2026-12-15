# CRM-X

A responsive sales CRM built with Next.js and React.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## GitHub Markdown storage

CRM-X reads and writes its business records through the server-side `/api/crm-data` route. GitHub is the source of truth; browser localStorage is no longer used for ongoing CRM persistence. On first load, existing `crmx-data` browser data is migrated once to GitHub and the old localStorage keys are removed after a successful migration.

Set these environment variables in Vercel (and in `.env.local` for local development):

- `GITHUB_TOKEN`: a fine-grained GitHub token with **Contents: Read and write** access to this repository.
- `GITHUB_REPOSITORY`: repository in `owner/name` format (defaults to `himanshuk-v2/crm-x`).
- `GITHUB_BRANCH`: branch to store data on (defaults to `main`).

Never expose `GITHUB_TOKEN` in a `NEXT_PUBLIC_*` variable or browser code. The repository should be private and access to the CRM application should be restricted to trusted users.

## Markdown data layout

- `data/pipelines/<pipeline-id>.md`: one file per pipeline, containing that pipeline and its deals.
- `data/companies/companies.md`: company/factory records.
- `data/contacts/contacts.md`: contact records.
- `data/products/products.md`: product records.
- `data/activities/activities.md`: tasks and activity records.
- `data/logs/YYYY-MM-DD.md`: audit events grouped by date.
- `data/settings/workspace.md`: workspace brand and appearance settings.

Each file contains readable Markdown with a fenced JSON data block. CRM-X reads and updates that block through its server route. GitHub commits each write; a successful save is shown only after GitHub accepts the update.

## Important operational notes

- GitHub is being used as a lightweight file-backed store, not a transactional database. Each save updates several Markdown files through GitHub's Contents API, so it can take a few seconds and is subject to GitHub API rate limits.
- This prototype does not yet implement user authentication, role-based authorization, multi-user conflict resolution, or transactional multi-file commits. Restrict access to the deployed app before storing real customer information.
- Do not edit the JSON data blocks manually while CRM-X is actively saving, because simultaneous edits can conflict.
