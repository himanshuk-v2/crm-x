"use client";

const DB_NAME = "crm-x-local-folder";
const STORE_NAME = "handles";
const HANDLE_KEY = "workspace";
let activeDirectory: any = null;

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not access local folder settings."));
  });
}

async function persistHandle(handle: any) {
  const db = await openHandleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not save folder permission."));
  });
  db.close();
  activeDirectory = handle;
}

export async function restoreLocalFolder(): Promise<{ handle: any | null; permission: boolean }> {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window) || typeof indexedDB === "undefined") {
    return { handle: null, permission: false };
  }
  const db = await openHandleDb();
  const handle = await new Promise<any>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(HANDLE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  if (!handle) return { handle: null, permission: false };
  const permission = await handle.queryPermission({ mode: "readwrite" });
  activeDirectory = handle;
  return { handle, permission: permission === "granted" };
}

export async function chooseLocalFolder(): Promise<any> {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
    throw new Error("Local folder access requires a supported desktop browser such as Chrome or Edge.");
  }
  const handle = await (window as any).showDirectoryPicker({ mode: "readwrite", id: "crm-x-data-folder" });
  const permission = await handle.requestPermission({ mode: "readwrite" });
  if (permission !== "granted") throw new Error("CRM-X needs read and write access to the selected folder.");
  await persistHandle(handle);
  await initializeFolder(handle);
  return handle;
}

export async function reconnectLocalFolder(handle: any): Promise<boolean> {
  if (!handle) return false;
  const permission = await handle.requestPermission({ mode: "readwrite" });
  if (permission !== "granted") return false;
  activeDirectory = handle;
  await persistHandle(handle);
  return true;
}

async function writeText(dir: any, name: string, value: string) {
  const file = await dir.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(value);
  await writable.close();
}

async function getDir(parent: any, name: string) {
  return parent.getDirectoryHandle(name, { create: true });
}

async function initializeFolder(root: any) {
  for (const name of ["Pipelines", "Contacts", "Companies", "Products", "Activities", "All Logs", "Settings", "Attachments"]) {
    await getDir(root, name);
  }
  await writeText(root, "README.md", "# CRM-X Local Data\n\nThis folder contains your human-readable CRM-X workspace data. Keep this folder backed up. Do not rename its internal folders while CRM-X is using it.\n");
}

function safeName(value: unknown) {
  return String(value || "record").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "record";
}

async function writeRecords(root: any, folder: string, records: any[]) {
  const dir = await getDir(root, folder);
  for (const record of records || []) {
    if (!record || typeof record !== "object") continue;
    const id = safeName(record.id);
    const name = safeName(record.name || record.title || [record.firstName, record.lastName].filter(Boolean).join("-") || id);
    const filename = id + "-" + name + ".json";
    await writeText(dir, filename, JSON.stringify(record, null, 2) + "\n");
  }
  for await (const [entryName] of (dir as any).entries()) {
    if (entryName.endsWith(".json") && !records.some((record: any) => entryName === safeName(record.id) + "-" + safeName(record.name || record.title || [record.firstName, record.lastName].filter(Boolean).join("-") || record.id) + ".json")) {
      await dir.removeEntry(entryName);
    }
  }
}

export async function readLocalWorkspace(handle = activeDirectory): Promise<any | null> {
  if (!handle) throw new Error("Select your CRM-X local data folder first.");
  try {
    const fileHandle = await handle.getFileHandle("workspace.json");
    const file = await fileHandle.getFile();
    const parsed = JSON.parse(await file.text());
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (error: any) {
    if (error?.name === "NotFoundError") return null;
    throw error;
  }
}

export async function writeLocalWorkspace(db: any, handle = activeDirectory) {
  if (!handle) throw new Error("Your CRM-X local folder is not connected.");
  await initializeFolder(handle);
  await writeText(handle, "workspace.json", JSON.stringify({ format: "CRM-X-WORKSPACE", version: 1, updatedAt: new Date().toISOString(), data: db }, null, 2) + "\n");
  await writeRecords(handle, "Pipelines", db.pipelines || []);
  const pipelineDir = await getDir(handle, "Pipelines");
  await writeRecords(pipelineDir, "Deals", db.deals || []);
  await writeRecords(handle, "Contacts", db.contacts || []);
  await writeRecords(handle, "Companies", db.companies || []);
  await writeRecords(handle, "Products", db.products || []);
  const activities = await getDir(handle, "Activities");
  await writeRecords(activities, "Tasks", db.tasks || []);
  await writeRecords(handle, "All Logs", [...(db.auditLog || []), ...(db.companyNotes || [])]);
  const settings = await getDir(handle, "Settings");
  await writeText(settings, "workspace.json", JSON.stringify({ brand: db.brand, theme: db.theme, accent: db.accent }, null, 2) + "\n");
  await writeText(settings, "users.json", JSON.stringify(db.users || [], null, 2) + "\n");
  await writeText(settings, "preferences.json", JSON.stringify({ contactTags: db.contactTags || [] }, null, 2) + "\n");
}

export async function localCrmDataRequest(input: string, init: RequestInit = {}): Promise<Response> {
  if (input !== "/api/crm-data") return fetch(input, init);
  const method = (init.method || "GET").toUpperCase();
  if (method === "GET") {
    const data = await readLocalWorkspace();
    return new Response(JSON.stringify({ db: data?.data || data || null }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  const current = await readLocalWorkspace();
  let next = current?.data || current || {};
  const body = init.body ? JSON.parse(String(init.body)) : {};
  if (method === "PUT") next = body;
  else if (method === "PATCH" && body.contact) {
    const contacts = Array.isArray(next.contacts) ? next.contacts : [];
    const exists = contacts.some((item: any) => item.id === body.contact.id);
    next = { ...next, contacts: exists ? contacts.map((item: any) => item.id === body.contact.id ? body.contact : item) : [body.contact, ...contacts] };
    next.contactTags = [...new Set([...(next.contactTags || []), ...(body.contact.tags || [])])].sort();
    const event = { id: Math.random().toString(36).slice(2, 10), at: new Date().toISOString(), entity: "Contact", action: exists ? "updated" : "created", recordId: body.contact.id, title: [body.contact.firstName, body.contact.lastName].filter(Boolean).join(" "), details: exists ? "Contact details updated." : "Contact created.", after: body.contact };
    next.auditLog = [event, ...(next.auditLog || [])];
    await writeLocalWorkspace(next);
    return new Response(JSON.stringify({ contacts: next.contacts, contactTags: next.contactTags, auditEvent: event }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  await writeLocalWorkspace(next);
  return new Response(JSON.stringify({ success: true, db: next }), { status: 200, headers: { "Content-Type": "application/json" } });
}

export function getActiveLocalFolderName() {
  return activeDirectory?.name || "";
}

export async function verifyLocalFolderAccess(handle: any): Promise<boolean> {
  if (!handle) return false;
  try {
    const permission = await handle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted") return false;
    await handle.getFileHandle("README.md");
    activeDirectory = handle;
    return true;
  } catch {
    return false;
  }
}
