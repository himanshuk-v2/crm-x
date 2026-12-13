# CRM-X

A responsive sales CRM prototype built with Next.js and React.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Prototype features

- Sales pipeline board with seven stages and drag-and-drop deal movement.
- Deal create/edit/delete, company/contact/product associations, and deal detail drawer.
- Contacts and companies directories, company profiles, and CSV export.
- Product catalogue and activity/task management with status and overdue filters.
- Global search, quick create, notifications, brand/accent/theme settings.
- Sample records and browser-local persistence using localStorage.

## Important prototype limitations

This initial prototype persists data in the browser's localStorage. It is not a multi-user database, not synchronized between devices, and not suitable for real customer information or public production use. The original concept of Markdown-backed records needs a secure persistence layer. A private GitHub repository alone is not a safe runtime database for customer records. Add authentication, authorization, server-side validation, backups, and secure storage before using live sales data.

Pipeline names are currently a front-end prototype setting; multiple independent pipeline configurations and their own stages will be implemented in a later stage. Favicon upload, document export, and server-side data storage are also planned follow-ups.
