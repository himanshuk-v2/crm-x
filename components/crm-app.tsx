"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  PanelsTopLeft,
  ContactRound,
  Building2,
  ShoppingCart,
  CalendarCheck,
  ChartNoAxesCombined,
  ListChecks,
  Settings2,
  Paperclip,
  Image as ImageIcon,
  X,
  Bell,
  Download,
  FileText,
  LoaderCircle,
  BriefcaseBusiness,
  Package,
  ListTodo,
  ArrowRight,
  Flag,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDealCurrency } from "@/lib/currencies";
import { exportSalesControlChart } from "@/lib/sales-control-chart";
import { toast as sonnerToast } from "sonner";
import { ConfirmAction } from "@/components/confirm-action";
import { PipelineKanban } from "@/components/pipeline-kanban";
import { chooseLocalFolder, localCrmDataRequest, readLocalWorkspace, restoreLocalFolder, reconnectLocalFolder, verifyLocalFolderAccess, writeLocalWorkspace } from "@/lib/local-folder-storage";
import PageSkeleton from "@/components/page-skeleton";

type Stage =
  | "New"
  | "Contacted"
  | "Qualified"
  | "Proposal"
  | "Negotiation"
  | "Won"
  | "Lost";
type ProductionRecord = {
  id: string;
  product: string;
  quantity: number | string;
  period: "day" | "week" | "month" | "year";
};
type MachineRecord = { id: string; name: string; quantity: number | string };
type Company = {
  id: string;
  name: string;
  website: string;
  phone: string;
  industry: string;
  city: string;
  description: string;
  email?: string;
  state?: string;
  address?: string;
  locationSource?: "manual" | "current";
  locationLink?: string;
  locationCoordinates?: string;
  tags?: string[];
  contactIds?: string[];
  production?: ProductionRecord[];
  machines?: MachineRecord[];
};
type ActivityAttachment = { name: string; dataUrl: string; type: string };
type CompanyNote = {
  id: string;
  companyId: string;
  text: string;
  at: string;
  images?: { name: string; dataUrl: string }[];
  attachments?: ActivityAttachment[];
};
type Contact = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  companyId: string;
  title: string;
  designation?: string;
  tags?: string[];
  locationSource?: "manual" | "current";
  locationLink?: string;
  locationCoordinates?: string;
  address?: string;
  phoneNumbers?: string[];
  whatsapp?: boolean[];
  contactType?: string;
  seniorityLevel?: string;
  socialProfile?: string;
  description?: string;
  birthday?: string;
};
type Product = {
  id: string;
  name: string;
  code: string;
  price: number;
  description: string;
};
type Pipeline = { id: string; name: string; stages: Stage[] };
type Deal = {
  id: string;
  name: string;
  companyId: string;
  contactIds: string[];
  productIds: string[];
  pipelineId: string;
  stage: Stage;
  value: number;
  currency?: string;
  closingDate: string;
  owner: string;
  source: string;
  notes: string;
};
type Task = {
  id: string;
  title: string;
  dueDate: string;
  status: "Not started" | "In progress" | "Completed" | "Deferred";
  priority: "Low" | "Normal" | "High";
  companyId: string;
  contactIds: string[];
  productIds: string[];
  notes: string;
};
type AuditEvent = {
  id: string;
  at: string;
  entity: "Deal" | "Task" | "Contact" | "Company" | "Product" | "Pipeline";
  action:
    | "created"
    | "updated"
    | "deleted"
    | "stage_changed"
    | "status_changed"
    | "activity_added"
    | "activity_deleted";
  recordId: string;
  title: string;
  details: string;
  noteId?: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
};
type WorkspaceUser = {
  id: string;
  fullName: string;
  designation: string;
  company: string;
  phone: string;
  email: string;
};
type DB = {
  users: WorkspaceUser[];
  pipelines: Pipeline[];
  companies: Company[];
  companyNotes: CompanyNote[];
  contacts: Contact[];
  contactTags: string[];
  products: Product[];
  deals: Deal[];
  tasks: Task[];
  auditLog: AuditEvent[];
  brand: string;
  theme: "light" | "dark";
  accent: string;
  [key: string]: any;
};
const stages: Stage[] = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
const today = new Date().toISOString().slice(0, 10);
type HeaderBootstrap = { brand: string; dueTasks: number };
function readHeaderBootstrap(): HeaderBootstrap | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(/(?:^|; )crm-x-header=([^;]+)/);
    if (!match) return null;
    const value = JSON.parse(decodeURIComponent(match[1]));
    if (typeof value.brand !== "string" || typeof value.dueTasks !== "number") return null;
    return { brand: value.brand === "CRM-X" ? "" : value.brand, dueTasks: Math.max(0, value.dueTasks) };
  } catch { return null; }
}
function writeHeaderBootstrap(db: DB): HeaderBootstrap {
  const value = {
    brand: db.brand || "",
    dueTasks: (db.tasks || []).filter((task) => task.status !== "Completed" && task.dueDate <= today).length,
  };
  if (typeof document !== "undefined") {
    document.cookie = `crm-x-header=${encodeURIComponent(JSON.stringify(value))}; path=/; max-age=31536000; SameSite=Lax`;
  }
  return value;
}
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const dealPath = (pipeline: Pipeline, deal: Deal) =>
  "/" +
  slugify(pipeline.name) +
  "/" +
  slugify(deal.name) +
  "-" +
  slugify(deal.id);
const taskPath = (task: Task, db: DB) => {
  const base = slugify(task.title) || "task";
  const duplicate = db.tasks.some((item) => item.id !== task.id && slugify(item.title) === base);
  const reserved = ["activities", "all-logs", "companies", "contacts", "edit-task", "new-tasks", "pipelines", "products", "settings"];
  return "/" + (duplicate || reserved.includes(base) ? base + "-" + slugify(task.id) : base);
};
const contactPath = (contact: Contact, db: DB) => {
  const companyName = db.companies.find((company) => company.id === contact.companyId)?.name || "";
  const base = [slugify([contact.firstName, contact.lastName].filter(Boolean).join(" ")), slugify(companyName)].filter(Boolean).join("-");
  const duplicate = db.contacts.some((item) => item.id !== contact.id && [slugify([item.firstName, item.lastName].filter(Boolean).join(" ")), slugify(db.companies.find((company) => company.id === item.companyId)?.name || "")].filter(Boolean).join("-") === base);
  return "/contacts/" + (duplicate ? base + "-" + slugify(contact.id) : base);
};
const copyContactEmail = async (email: string) => {
  if (!email) return;
  try {
    await navigator.clipboard.writeText(email);
    sonnerToast.success("Email ID copied.");
  } catch {
    sonnerToast.error("Could not copy email ID.");
  }
};
const activateContactPhone = async (phone: string) => {
  if (!phone) return;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    window.location.href = "tel:" + phone.replace(/[^+\\d]/g, "");
    return;
  }
  try {
    await navigator.clipboard.writeText(phone);
    sonnerToast.success("Phone number copied.");
  } catch {
    sonnerToast.error("Could not copy phone number.");
  }
};
const uid = () => Math.random().toString(36).slice(2, 10);
const seed: DB = {
  pipelines: [
    { id: "pl-botx", name: "Bot X", stages: [...stages] },
    { id: "pl-industrial", name: "Industrial Automation", stages: [...stages] },
  ],
  auditLog: [],
  companyNotes: [],
  users: [],
  brand: "CRM-X",
  theme: "light",
  accent: "#16a36a",
  companies: [
    {
      id: "c1",
      name: "Devgiri Exports",
      website: "devgiriexports.com",
      phone: "+91 98100 11001",
      industry: "Home textiles",
      city: "Panipat, India",
      description: "Manufacturer and exporter of bath rugs and home textiles.",
    },
    {
      id: "c2",
      name: "Welspun Living",
      website: "welspunliving.com",
      phone: "+91 265 249 0800",
      industry: "Home textiles",
      city: "Mumbai, India",
      description: "Global home textiles business.",
    },
    {
      id: "c3",
      name: "Z&Z Textiles",
      website: "zztextiles.com",
      phone: "+880 1711 000000",
      industry: "Garments",
      city: "Dhaka, Bangladesh",
      description: "Textile and garment manufacturing group.",
    },
    {
      id: "c4",
      name: "Aster Fabrics",
      website: "asterfabrics.example",
      phone: "+91 98765 43210",
      industry: "Technical textiles",
      city: "Tiruppur, India",
      description: "Growing textile manufacturer.",
    },
  ],
  contactTags: [],
  contacts: [
    {
      id: "p1",
      firstName: "Sandeep",
      lastName: "Sharma",
      email: "sandeep@devgiriexports.com",
      phone: "+91 98100 11001",
      companyId: "c1",
      title: "Director",
    },
    {
      id: "p2",
      firstName: "Rashidul",
      lastName: "Islam",
      email: "rashidul@zztextiles.com",
      phone: "+880 1711 000000",
      companyId: "c3",
      title: "Managing Director",
    },
    {
      id: "p3",
      firstName: "Pankaj",
      lastName: "Mehta",
      email: "pankaj@welspun.com",
      phone: "+91 98200 11111",
      companyId: "c2",
      title: "Purchase Manager",
    },
    {
      id: "p4",
      firstName: "Anita",
      lastName: "Rao",
      email: "anita@asterfabrics.example",
      phone: "+91 98765 43210",
      companyId: "c4",
      title: "Operations Head",
    },
  ],
  products: [
    {
      id: "r1",
      name: "SmartMRT Overhead Conveyor",
      code: "MRT-01",
      price: 18500000,
      description: "RFID-enabled overhead material transport system.",
    },
    {
      id: "r2",
      name: "Hansa Mixer",
      code: "HMX-20",
      price: 2450000,
      description: "Industrial mixing solution.",
    },
    {
      id: "r3",
      name: "Atlas Trims Storage",
      code: "ATL-90",
      price: 6800000,
      description: "Automated trims storage and retrieval.",
    },
  ],
  deals: [
    {
      id: "d1",
      name: "Bath rug material handling",
      companyId: "c1",
      contactIds: ["p1"],
      productIds: ["r1"],
      pipelineId: "pl-botx",
      stage: "Proposal",
      value: 18500000,
      closingDate: "2027-02-15",
      owner: "Himanshu",
      source: "Referral",
      notes: "Share reference report and confirm plant layout.",
    },
    {
      id: "d2",
      name: "Garment line automation",
      companyId: "c3",
      contactIds: ["p2"],
      productIds: ["r1", "r3"],
      pipelineId: "pl-botx",
      stage: "Qualified",
      value: 22000000,
      closingDate: "2027-03-20",
      owner: "Himanshu",
      source: "ITME 2026",
      notes: "16 lines, 416 workstations.",
    },
    {
      id: "d3",
      name: "Mixer spare parts",
      companyId: "c2",
      contactIds: ["p3"],
      productIds: ["r2"],
      pipelineId: "pl-botx",
      stage: "Negotiation",
      value: 2450000,
      closingDate: "2027-01-30",
      owner: "Himanshu",
      source: "Existing customer",
      notes: "Commercial terms under review.",
    },
    {
      id: "d4",
      name: "Factory assessment",
      companyId: "c4",
      contactIds: ["p4"],
      productIds: [],
      pipelineId: "pl-industrial",
      stage: "New",
      value: 950000,
      closingDate: "2027-04-10",
      owner: "Himanshu",
      source: "Website",
      notes: "Initial discovery.",
    },
    {
      id: "d5",
      name: "Storage system",
      companyId: "c2",
      contactIds: ["p3"],
      productIds: ["r3"],
      pipelineId: "pl-botx",
      stage: "Won",
      value: 6800000,
      closingDate: "2026-11-28",
      owner: "Himanshu",
      source: "Referral",
      notes: "Order confirmed.",
    },
  ],
  tasks: [
    {
      id: "t1",
      title: "Send Welspun reference report",
      dueDate: "2026-12-15",
      status: "Not started",
      priority: "High",
      companyId: "c1",
      contactIds: ["p1"],
      productIds: ["r1"],
      notes: "Follow up with supplier.",
    },
    {
      id: "t2",
      title: "Share revised technical proposal",
      dueDate: "2026-12-12",
      status: "In progress",
      priority: "Normal",
      companyId: "c3",
      contactIds: ["p2"],
      productIds: ["r1"],
      notes: "Confirm layout assumptions.",
    },
    {
      id: "t3",
      title: "Review packing and documentation charges",
      dueDate: "2026-12-10",
      status: "Completed",
      priority: "Normal",
      companyId: "c2",
      contactIds: ["p3"],
      productIds: ["r2"],
      notes: "",
    },
    {
      id: "t4",
      title: "Call operations team",
      dueDate: "2026-12-08",
      status: "Not started",
      priority: "Low",
      companyId: "c4",
      contactIds: ["p4"],
      productIds: [],
      notes: "Arrange discovery call.",
    },
  ],
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);
const initials = (s: string) =>
  s
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const emptyDB = (): DB => JSON.parse(JSON.stringify(seed));
// Keep the loaded workspace in memory while Next.js switches between CRM routes.
// This is not browser storage; a full refresh still loads the latest workspace data from the selected local folder.
let cachedWorkspace: DB | null = null;
// Keep writes ordered even when Next.js remounts CRMApp during route changes.
let workspaceSaveQueue: Promise<any> = Promise.resolve();
type PendingWorkspace = { revision: string; savedAt: string; db: DB };
const PENDING_WORKSPACE_DB = "crm-x-recovery";
const PENDING_WORKSPACE_STORE = "pending";
function openPendingWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PENDING_WORKSPACE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(PENDING_WORKSPACE_STORE)) request.result.createObjectStore(PENDING_WORKSPACE_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local recovery storage."));
  });
}
async function savePendingWorkspace(db: DB): Promise<string> {
  const revision = crypto.randomUUID();
  const connection = await openPendingWorkspaceDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = connection.transaction(PENDING_WORKSPACE_STORE, "readwrite");
    transaction.objectStore(PENDING_WORKSPACE_STORE).put({ revision, savedAt: new Date().toISOString(), db }, "workspace");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Could not save the local recovery copy."));
    transaction.onabort = () => reject(transaction.error || new Error("Local recovery save was interrupted."));
  });
  connection.close();
  return revision;
}
async function readPendingWorkspace(): Promise<PendingWorkspace | null> {
  if (typeof indexedDB === 'undefined') return null;
  const connection = await openPendingWorkspaceDb();
  const record = await new Promise<PendingWorkspace | null>((resolve, reject) => {
    const request = connection.transaction(PENDING_WORKSPACE_STORE, "readonly").objectStore(PENDING_WORKSPACE_STORE).get("workspace");
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Could not read local recovery data."));
  });
  connection.close();
  return record;
}
async function clearPendingWorkspace(revision?: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const connection = await openPendingWorkspaceDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = connection.transaction(PENDING_WORKSPACE_STORE, "readwrite");
    const store = transaction.objectStore(PENDING_WORKSPACE_STORE);
    if (revision === undefined) store.delete("workspace");
    else {
      const request = store.get("workspace");
      request.onsuccess = () => { if (request.result?.revision === revision) store.delete('workspace'); };
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Could not clear synced recovery data."));
  });
  connection.close();
}
let pendingWorkspaceRetryTimer: ReturnType<typeof setTimeout> | null = null;
let pendingWorkspaceRetryDelay = 5000;
async function syncPendingWorkspaceToLocalFolder(): Promise<void> {
  const pending = await readPendingWorkspace();
  if (!pending?.db) return;
  const response = await localCrmDataRequest("/api/crm-data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pending.db) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Local folder sync failed.");
  await clearPendingWorkspace(pending.revision);
  pendingWorkspaceRetryDelay = 5000;
}
function schedulePendingWorkspaceRetry(): void {
  if (typeof window === 'undefined' || pendingWorkspaceRetryTimer) return;
  pendingWorkspaceRetryTimer = window.setTimeout(async () => {
    pendingWorkspaceRetryTimer = null;
    try { await syncPendingWorkspaceToLocalFolder(); }
    catch { pendingWorkspaceRetryDelay = Math.min(pendingWorkspaceRetryDelay * 2, 60000); schedulePendingWorkspaceRetry(); }
  }, pendingWorkspaceRetryDelay);
}
function App({
  initialPage = "Pipelines",
  children,
}: {
  initialPage?: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const navigate = (next: string) => {
    setPage(next);
    router.push(
      (
        {
          Pipelines: "/pipelines",
          Contacts: "/contacts",
          Companies: "/companies",
          Products: "/products",
          Activities: "/activities",
          "All logs": "/all-logs",
          Settings: "/settings",
        } as Record<string, string>
      )[next] || "/pipelines",
    );
  };
  const [brandNameDraft, setBrandNameDraft] = useState(() => (cachedWorkspace || emptyDB()).brand);
  const [headerBootstrap, setHeaderBootstrap] = useState<HeaderBootstrap | null>(() => readHeaderBootstrap());
  const [faviconVersion, setFaviconVersion] = useState(0);
  const [faviconExists, setFaviconExists] = useState(true);
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [headerProgress, setHeaderProgress] = useState<number | null>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const brandNameFocusedRef = useRef(false);
  const brandNameSavePendingRef = useRef(false);
  const [saveStatusLabel, setSaveStatusLabel] = useState("Saving changes...");
  const [localFolderHandle, setLocalFolderHandle] = useState<any>(null),
    [localFolderReady, setLocalFolderReady] = useState(false),
    [localFolderBusy, setLocalFolderBusy] = useState(false),
    [localFolderError, setLocalFolderError] = useState(""),
    [db, setDbState] = useState<DB>(() => cachedWorkspace || emptyDB()),
    [ready, setReady] = useState(() => cachedWorkspace !== null),
    [isSaving, setIsSaving] = useState(false),
    [page, setPage] = useState(initialPage),
    [query, setQuery] = useState(""),
    [contactsSearch, setContactsSearch] = useState(""),
    [contactsPage, setContactsPage] = useState(1),
    [contactsPageSize, setContactsPageSize] = useState("25"),
    [companiesSearch, setCompaniesSearch] = useState(""),
    [companiesPage, setCompaniesPage] = useState(1),
    [companiesPageSize, setCompaniesPageSize] = useState("25"),
    [contactTagFilter, setContactTagFilter] = useState(""),
    [contactRoleFilter, setContactRoleFilter] = useState(""),
    [modal, setModal] = useState<{ type: string; item?: any } | null>(null),
    [activePipeline, setActivePipeline] = useState("Bot X"),
    [taskFilter, setTaskFilter] = useState("Overdue"),
    [selectedCompany, setSelectedCompany] = useState<string | null>(null),
    [selectedDeal, setSelectedDeal] = useState<string | null>(null),
    [toast, setToast] = useState(""),
    [mobileNav, setMobileNav] = useState(false),
    [logsPage, setLogsPage] = useState(1),
    [logsPageSize, setLogsPageSize] = useState("25"),
    [logsSearch, setLogsSearch] = useState(""),
    [reportMode, setReportMode] = useState<"full" | "weekly" | "today" | "sales-control" | null>(
      null,
    ),
    [reportPipelines, setReportPipelines] = useState<string[]>([]),
    [pipelineAction, setPipelineAction] = useState<Pipeline | null>(null),
    [pipelineActionOpen, setPipelineActionOpen] = useState(false),
    [pipelineEditName, setPipelineEditName] = useState(""),
    [pipelineDeleteOpen, setPipelineDeleteOpen] = useState(false),
    [pipelineDeleteText, setPipelineDeleteText] = useState("");
  const skipAutoSaveRef = useRef<DB | null>(cachedWorkspace);
  const dbRef = useRef(db);
  const setDb: React.Dispatch<React.SetStateAction<DB>> = (value) => {
    const next = typeof value === 'function' ? (value as (previous: DB) => DB)(dbRef.current) : value;
    dbRef.current = next;
    setDbState(next);
    setHeaderBootstrap(writeHeaderBootstrap(next));
    if (skipAutoSaveRef.current !== next) void writeLocalWorkspace(next).then(() => savePendingWorkspace(next)).catch((error) => {
      console.error("CRM-X local folder save failed:", error);
      setLocalFolderReady(false);
      setLocalFolderError("CRM-X could not write to the selected folder. Reconnect it to continue.");
      sonnerToast.error("Local folder write failed. Reconnect the folder.");
    });
  };
  const uploadFavicon = async (file: File | null) => {
    if (!file) return;
    const allowedTypes = ["image/png", "image/x-icon", "image/vnd.microsoft.icon", "image/svg+xml"];
    if (!allowedTypes.includes(file.type)) {
      sonnerToast.error("Please upload a PNG, ICO or SVG favicon.");
      if (faviconInputRef.current) faviconInputRef.current.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      sonnerToast.error("Favicon must be 1 MB or smaller.");
      if (faviconInputRef.current) faviconInputRef.current.value = "";
      return;
    }
    setFaviconUploading(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => { const value = String(reader.result || ""); resolve(value.slice(value.indexOf(",") + 1)); };
        reader.onerror = () => reject(new Error("Could not read the selected file."));
        reader.readAsDataURL(file);
      });
      const result = await new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", "/api/favicon");
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setHeaderProgress(Math.round((event.loaded / event.total) * 100));
        };
        xhr.onload = () => {
          let payload: any = {};
          try { payload = JSON.parse(xhr.responseText || "{}"); } catch {}
          if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
          else reject(new Error(payload.error || "Favicon upload failed."));
        };
        xhr.onerror = () => reject(new Error("Favicon upload failed. Please check your connection."));
        xhr.send(JSON.stringify({ data, mimeType: file.type }));
      });
      setFaviconVersion(Date.now());
      setFaviconExists(true);
      sonnerToast.success("Favicon updated.");
    } catch (error: any) { sonnerToast.error(error.message || "Could not upload favicon."); }
    finally { setFaviconUploading(false); setHeaderProgress(null); if (faviconInputRef.current) faviconInputRef.current.value = ""; }
  };
  const [inrRates, setInrRates] = useState<Record<string, number>>({ INR: 1 }),
    [exchangeRatesLoading, setExchangeRatesLoading] = useState(false),
    [backupBusy, setBackupBusy] = useState(false),
    [importCandidate, setImportCandidate] = useState<any>(null),
    [importFileName, setImportFileName] = useState(""),
    [importDialogOpen, setImportDialogOpen] = useState(false),
    [clearDataOpen, setClearDataOpen] = useState(false),
    [clearDataText, setClearDataText] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = await restoreLocalFolder();
        if (cancelled) return;
        setLocalFolderHandle(restored.handle);
        if (restored.permission) setLocalFolderReady(true);
        else if (restored.handle) setLocalFolderError("Reconnect access to your selected CRM-X folder to continue.");
      } catch (error: any) {
        if (!cancelled) setLocalFolderError(error?.message || "Could not restore local folder access.");
      }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (!localFolderReady || !localFolderHandle) return;
    let checking = false;
    const verify = async () => {
      if (checking) return;
      checking = true;
      const accessible = await verifyLocalFolderAccess(localFolderHandle);
      if (!accessible) {
        setLocalFolderReady(false);
        setLocalFolderError("Your local CRM-X folder is unavailable or its permission was revoked. Reconnect it to continue.");
      }
      checking = false;
    };
    window.addEventListener("focus", verify);
    document.addEventListener("visibilitychange", verify);
    return () => {
      window.removeEventListener("focus", verify);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [localFolderReady, localFolderHandle]);
  const selectLocalFolder = async () => {
    setLocalFolderBusy(true);
    setLocalFolderError("");
    try {
      const handle = await chooseLocalFolder();
      if (ready) await writeLocalWorkspace(db, handle);
      setLocalFolderHandle(handle);
      setLocalFolderReady(true);
      sonnerToast.success("Local storage is ready.");
    } catch (error: any) {
      if (error?.name !== "AbortError") setLocalFolderError(error?.message || "Could not connect the selected folder.");
    } finally {
      setLocalFolderBusy(false);
    }
  };
  const reconnectSelectedFolder = async () => {
    setLocalFolderBusy(true);
    setLocalFolderError("");
    try {
      const ok = await reconnectLocalFolder(localFolderHandle);
      if (!ok) throw new Error("Folder access was not granted. Select the folder again.");
      setLocalFolderReady(true);
    } catch (error: any) {
      setLocalFolderError(error?.message || "Could not reconnect the folder.");
    } finally {
      setLocalFolderBusy(false);
    }
  };
  useEffect(() => {
    const href = "/favicon.ico?v=" + (faviconVersion || Date.now());
    // Only update the link owned by CRM-X. Next.js may manage other icon
    // links in <head>; removing those manually can desynchronise React's DOM.
    let icon = document.getElementById("crm-x-dynamic-favicon") as HTMLLinkElement | null;
    if (!icon) {
      icon = document.createElement("link");
      icon.id = "crm-x-dynamic-favicon";
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = href;
  }, [faviconVersion]);

  const savePendingRef = useRef(0);
  const trackSave = (task: Promise<any>) => {
    savePendingRef.current += 1;
    setIsSaving(true);
    setHeaderProgress(0);
    return task.then(
      (value) => {
        setHeaderProgress(100);
        return value;
      },
      (error) => {
        setHeaderProgress(0);
        throw error;
      },
    ).finally(() => {
      savePendingRef.current = Math.max(0, savePendingRef.current - 1);
      if (savePendingRef.current === 0) {
        window.setTimeout(() => {
          if (savePendingRef.current === 0) {
            setIsSaving(false);
            setHeaderProgress(null);
            setSaveStatusLabel("Saving changes...");
          }
        }, 350);
      }
    });
  };
  const exportFullBackup = async () => {
    setBackupBusy(true);
    try {
      await workspaceSaveQueue;
      const response = await localCrmDataRequest("/api/crm-data", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Could not read the latest CRM data.");
      const payload = {
        format: "CRM-X-FULL-BACKUP",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: result.db || {},
      };
      const stamp = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const filename =
        "CRM-X-Full-Backup-" +
        stamp.getFullYear() +
        "-" +
        pad(stamp.getMonth() + 1) +
        "-" +
        pad(stamp.getDate()) +
        "-" +
        pad(stamp.getHours()) +
        "-" +
        pad(stamp.getMinutes()) +
        "-" +
        pad(stamp.getSeconds()) +
        ".json";
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      sonnerToast.success("Full CRM-X backup exported.");
    } catch (error: any) {
      sonnerToast.error("Backup export failed: " + error.message);
    } finally {
      setBackupBusy(false);
    }
  };
  const chooseBackupFile = async (file: File | null) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const backupData =
        parsed?.format === "CRM-X-FULL-BACKUP" && parsed?.version === 1
          ? parsed.data
          : parsed?.format === undefined
            ? parsed
            : null;
      if (
        !backupData ||
        typeof backupData !== "object" ||
        Array.isArray(backupData)
      )
        throw new Error("This is not a supported CRM-X full backup.");
      const required = [
        "pipelines",
        "deals",
        "companies",
        "contacts",
        "products",
        "tasks",
        "auditLog",
      ];
      for (const key of required)
        if (!Array.isArray(backupData[key]))
          throw new Error(
            "The backup is incomplete: " + key + " is missing or invalid.",
          );
      if (
        backupData.companyNotes !== undefined &&
        !Array.isArray(backupData.companyNotes)
      )
        throw new Error("The backup contains invalid company activity notes.");
      setImportCandidate(backupData);
      setImportFileName(file.name);
      setImportDialogOpen(true);
    } catch (error: any) {
      sonnerToast.error("Could not read backup: " + error.message);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };
  const restoreFullBackup = async () => {
    if (!importCandidate) return;
    setBackupBusy(true);
    try {
      await workspaceSaveQueue;
      const recoverySnapshot = { ...emptyDB(), ...importCandidate };
      const recoveryRevision = await savePendingWorkspace(recoverySnapshot);
      const response = await trackSave(
        localCrmDataRequest("/api/crm-data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(importCandidate),
        }),
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error || "The selected local folder could not save the imported backup.",
        );
      const restored = {
        ...emptyDB(),
        ...importCandidate,
        companyNotes: Array.isArray(importCandidate.companyNotes)
          ? importCandidate.companyNotes
          : [],
      };
      await clearPendingWorkspace(recoveryRevision);
      cachedWorkspace = restored;
      skipAutoSaveRef.current = restored;
      setDb(restored);
      setActivePipeline(restored.pipelines[0]?.name || "");
      setSelectedCompany(null);
      setSelectedDeal(null);
      setLogsPage(1);
      setImportDialogOpen(false);
      setImportCandidate(null);
      setImportFileName("");
      if (importInputRef.current) importInputRef.current.value = "";
      sonnerToast.success("CRM-X has been restored from the backup.");
    } catch (error: any) {
      sonnerToast.error(
        "Import failed. Your current CRM data has not been replaced. " +
          error.message,
      );
    } finally {
      setBackupBusy(false);
    }
  };
  useEffect(() => {
    if (!brandNameFocusedRef.current) setBrandNameDraft(db.brand || "");
  }, [db.brand]);
  useEffect(() => {
    let cancelled = false;
    if (!localFolderReady) return () => { cancelled = true; };
    (async () => {
      try {
        const folderData = await readLocalWorkspace(localFolderHandle);
        if (folderData?.data || folderData) {
          const saved = folderData?.data || folderData;
          const merged = { ...emptyDB(), ...saved, companyNotes: Array.isArray(saved.companyNotes) ? saved.companyNotes : [] };
          if (!Array.isArray(merged.pipelines) || !merged.pipelines.length) merged.pipelines = [{ id: "pl-botx", name: "Bot X", stages: [...stages] }];
          merged.deals = (merged.deals || []).map((d: Deal) => ({ ...d, pipelineId: d.pipelineId || merged.pipelines[0]?.id || "pl-botx" }));
          cachedWorkspace = merged; skipAutoSaveRef.current = merged; dbRef.current = merged; setDbState(merged);
          await writeLocalWorkspace(merged, localFolderHandle);
          setHeaderBootstrap(writeHeaderBootstrap(merged)); setActivePipeline(merged.pipelines[0]?.name || ""); setReady(true);
          return;
        }
        const pending = await readPendingWorkspace();
        if (cancelled) return;
        if (pending?.db) {
          const recovered = { ...emptyDB(), ...pending.db };
          // Older recovery snapshots may not contain the saved workspace brand.
          // Preserve the current local workspace brand rather than letting a stale local
          // snapshot blank the header during the first render after refresh.
          if (!recovered.brand?.trim() || recovered.brand.trim() === "CRM-X") {
            try {
              const latestResponse = await localCrmDataRequest("/api/crm-data", { cache: "no-store" });
              const latestResult = await latestResponse.json();
              const latestBrand = latestResult?.db?.brand;
              if (latestResponse.ok && typeof latestBrand === "string" && latestBrand.trim() && latestBrand.trim() !== "CRM-X") {
                recovered.brand = latestBrand;
              }
            } catch (brandLoadError) {
              console.warn("Could not refresh workspace brand from local recovery data:", brandLoadError);
            }
          }
          dbRef.current = recovered;
          cachedWorkspace = recovered;
          setDbState(recovered);
          setHeaderBootstrap(writeHeaderBootstrap(recovered));
          setActivePipeline(recovered.pipelines[0]?.name || "");
          setReady(true);
          try {
            const recoveryResponse = await localCrmDataRequest("/api/crm-data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(recovered) });
            const recoveryResult = await recoveryResponse.json();
            if (!recoveryResponse.ok) throw new Error(recoveryResult.error || "Local folder recovery failed.");
            await clearPendingWorkspace(pending.revision);
          } catch (recoveryError: any) {
            schedulePendingWorkspaceRetry();
            if (!cancelled) sonnerToast.error("Recovered your unsynced changes on this device. Local folder sync will be retried: " + recoveryError.message);
          }
          return;
        }
        if (cachedWorkspace) {
          await writeLocalWorkspace(cachedWorkspace, localFolderHandle);
          setActivePipeline(cachedWorkspace.pipelines[0]?.name || "");
          setReady(true);
          return;
        }
        const response = await localCrmDataRequest("/api/crm-data", { cache: "no-store" });
        let result: any;
        const totalBytes = Number(response.headers.get("content-length") || 0);
        if (response.body && totalBytes > 0) {
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let loadedBytes = 0;
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            chunks.push(part.value);
            loadedBytes += part.value.length;
            setHeaderProgress(Math.min(99, Math.round((loadedBytes / totalBytes) * 100)));
          }
          const body = new Uint8Array(loadedBytes);
          let offset = 0;
          chunks.forEach((chunk) => { body.set(chunk, offset); offset += chunk.length; });
          result = JSON.parse(new TextDecoder().decode(body));
        } else {
          result = await response.json();
        }
        if (!response.ok)
          throw new Error(
            result.error || "Could not load CRM data from the selected folder.",
          );
        if (cancelled) return;
        let saved = result.db || {};
        const remoteHasData =
          saved.pipelines?.length ||
          saved.companies?.length ||
          saved.contacts?.length ||
          saved.products?.length ||
          saved.tasks?.length ||
          saved.auditLog?.length;
        if (!remoteHasData) {
          const legacy = localStorage.getItem("crmx-data");
          if (legacy) {
            try {
              const oldData = JSON.parse(legacy);
              saved = { ...emptyDB(), ...oldData };
              const migration = await localCrmDataRequest("/api/crm-data", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(saved),
              });
              const migrated = await migration.json();
              if (!migration.ok)
                throw new Error(
                  migrated.error || "Legacy data migration failed",
                );
              localStorage.removeItem("crmx-data");
              localStorage.removeItem("crmx-active-pipeline");
            } catch (migrationError: any) {
              throw new Error(
                "Could not migrate existing browser data to the selected folder: " +
                  migrationError.message,
              );
            }
          }
        }
        const merged = {
          ...emptyDB(),
          ...saved,
          companyNotes: Array.isArray(saved.companyNotes)
            ? saved.companyNotes
            : [],
        };
        if (!Array.isArray(merged.pipelines) || !merged.pipelines.length)
          merged.pipelines = [
            { id: "pl-botx", name: "Bot X", stages: [...stages] },
          ];
        merged.deals = (merged.deals || []).map((d: Deal) => ({
          ...d,
          pipelineId: d.pipelineId || merged.pipelines[0]?.id || "pl-botx",
        }));
        await writeLocalWorkspace(merged, localFolderHandle);
        document.cookie = `crm-x-accent=${encodeURIComponent(merged.accent || "#16a36a")}; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.style.setProperty("--crm-accent", merged.accent || "#16a36a");
        cachedWorkspace = merged;
        skipAutoSaveRef.current = merged;
        dbRef.current = merged;
        setHeaderBootstrap(writeHeaderBootstrap(merged));
        setDbState(merged);
        const requestedPipeline = new URLSearchParams(
          window.location.search,
        ).get("pipeline");
        const requested = merged.pipelines.find(
          (p: Pipeline) => slugify(p.name) === requestedPipeline,
        );
        setActivePipeline(requested?.name || merged.pipelines[0]?.name || "");
        setReady(true);
        setHeaderProgress(null);
      } catch (error: any) {
        setHeaderProgress(null);
        if (!cancelled)
          sonnerToast.error(
            "Local CRM data could not be loaded: " + error.message,
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [localFolderReady]);
  useEffect(() => {
    if (!ready) return;
    const requestedPipeline = new URLSearchParams(window.location.search).get(
      "pipeline",
    );
    if (!requestedPipeline) return;
    const requested = db.pipelines.find(
      (p) => slugify(p.name) === requestedPipeline,
    );
    if (requested) setActivePipeline(requested.name);
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.classList.toggle("dark", db.theme === "dark");
    root.style.setProperty("--primary", db.accent || "#16a36a");
    root.style.setProperty("--ring", db.accent || "#16a36a");
    root.style.setProperty("--crm-accent", db.accent || "#16a36a");
    root.style.setProperty(
      "--accent-ui",
      db.theme === "dark" ? "#26312b" : "#edf3ef",
    );
  }, [db.theme, db.accent, ready]);
  useEffect(() => {
    if (!ready) return;
    if (skipAutoSaveRef.current === db) {
      skipAutoSaveRef.current = null;
      cachedWorkspace = db;
      return;
    }
    cachedWorkspace = db;
    const saveTask = workspaceSaveQueue.then(async () => {
      const snapshot = dbRef.current;
      cachedWorkspace = snapshot;
      const revision = await savePendingWorkspace(snapshot);
      const response = await localCrmDataRequest("/api/crm-data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snapshot),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Local folder save failed");
      await clearPendingWorkspace(revision);
      if (brandNameSavePendingRef.current) {
        brandNameSavePendingRef.current = false;
        sonnerToast.success("Brand name updated.");
      }
    });
    workspaceSaveQueue = saveTask.then(
      () => undefined,
      () => undefined,
    );
    trackSave(saveTask).catch((error) => {
      if (brandNameSavePendingRef.current) brandNameSavePendingRef.current = false;
      schedulePendingWorkspaceRetry();
      setLocalFolderReady(false);
      setLocalFolderError("CRM-X could not save to the selected folder. Reconnect it to continue.");
      sonnerToast.error("Could not save to the local folder: " + error.message);
    });
  }, [db, ready]);
  useEffect(() => {
    if (!toast) return;
    sonnerToast.success(toast);
    const t = setTimeout(() => setToast(""), 100);
    return () => clearTimeout(t);
  }, [toast]);
  const update = <K extends keyof DB>(key: K, items: DB[K]) => {
    if (key === "deals") setSaveStatusLabel("Updating Deal...");
    setDb((d) => {
      const next = { ...d, [key]: items } as DB;
      const entityByKey: any = {
        deals: "Deal",
        tasks: "Task",
        contacts: "Contact",
        companies: "Company",
        products: "Product",
        pipelines: "Pipeline",
      };
      const entity = entityByKey[key as string];
      if (!entity || !Array.isArray(items)) return next;
      const before = (d as any)[key] as any[];
      const after = items as any[];
      const events: AuditEvent[] = [];
      const titleOf = (x: any) =>
        x.name ||
        x.title ||
        [x.firstName, x.lastName].filter(Boolean).join(" ") ||
        "Untitled record";
      const log = (
        action: AuditEvent["action"],
        record: any,
        details: string,
        before?: any,
        after?: any,
      ) => {
        const linkedCompany =
          entity === "Deal"
            ? d.companies.find((c: Company) => c.id === record.companyId)
            : null;
        const activityDetails =
          entity === "Deal"
            ? details +
              " · Company: " +
              (linkedCompany?.name || "No company linked")
            : details;
        events.push({
          id: uid(),
          at: new Date().toISOString(),
          entity,
          action,
          recordId: record.id,
          title: titleOf(record),
          details: activityDetails,
          ...(before ? { before: { ...before } } : {}),
          ...(after ? { after: { ...after } } : {}),
        });
      };
      before.forEach((old) => {
        const fresh = after.find((x) => x.id === old.id);
        if (!fresh) {
          log("deleted", old, entity + " deleted", old);
          return;
        }
        if (entity === "Deal" && old.stage !== fresh.stage)
          log(
            "stage_changed",
            fresh,
            "Stage changed from " + old.stage + " to " + fresh.stage,
            old,
            fresh,
          );
        else if (entity === "Task" && old.status !== fresh.status)
          log(
            "status_changed",
            fresh,
            "Task status changed from " + old.status + " to " + fresh.status,
            old,
            fresh,
          );
        else if (JSON.stringify(old) !== JSON.stringify(fresh)) {
          if (entity === "Company") {
            const labels: Record<string, string> = {
              name: "Company name",
              website: "Website",
              phone: "Phone",
              industry: "Industry",
              city: "Location",
              description: "Description",
            };
            const scalarKeys = Object.keys({ ...old, ...fresh }).filter(
              (key) =>
                !["id", "production", "machines"].includes(key) &&
                JSON.stringify(old[key]) !== JSON.stringify(fresh[key]),
            );
            if (scalarKeys.length) {
              const beforeChanged: any = {};
              const afterChanged: any = {};
              scalarKeys.forEach((key) => {
                beforeChanged[key] = old[key];
                afterChanged[key] = fresh[key];
              });
              log(
                "updated",
                fresh,
                "Factory details updated: " +
                  scalarKeys.map((key) => labels[key] || key).join(", "),
                beforeChanged,
                afterChanged,
              );
            }
            const compareRows = (
              kind: "production" | "machines",
              rowsBefore: any[] = [],
              rowsAfter: any[] = [],
            ) => {
              const rowName = (row: any) =>
                kind === "production"
                  ? row.product || "Unnamed product"
                  : row.name || "Unnamed machine";
              const rowInfo = (row: any) =>
                kind === "production"
                  ? rowName(row) +
                    " — " +
                    (row.quantity ?? "—") +
                    " per " +
                    (row.period || "day")
                  : rowName(row) + " — quantity " + (row.quantity ?? "—");
              rowsAfter.forEach((row) => {
                const prior = rowsBefore.find((x) => x.id === row.id);
                if (!prior)
                  log(
                    "updated",
                    fresh,
                    (kind === "production"
                      ? "Product Mix added: "
                      : "Machine added: ") + rowInfo(row),
                  );
                else if (JSON.stringify(prior) !== JSON.stringify(row))
                  log(
                    "updated",
                    fresh,
                    (kind === "production"
                      ? "Product Mix updated: "
                      : "Machine updated: ") + rowInfo(row),
                  );
              });
              rowsBefore.forEach((row) => {
                if (!rowsAfter.some((x) => x.id === row.id))
                  log(
                    "updated",
                    fresh,
                    (kind === "production"
                      ? "Product Mix removed: "
                      : "Machine removed: ") + rowInfo(row),
                  );
              });
            };
            compareRows(
              "production",
              Array.isArray(old.production) ? old.production : [],
              Array.isArray(fresh.production) ? fresh.production : [],
            );
            compareRows(
              "machines",
              Array.isArray(old.machines) ? old.machines : [],
              Array.isArray(fresh.machines) ? fresh.machines : [],
            );
          } else log("updated", fresh, entity + " details updated", old, fresh);
        }
      });
      after.forEach((fresh) => {
        if (!before.some((old) => old.id === fresh.id))
          log(
            "created",
            fresh,
            entity === "Company"
              ? "Factory created"
              : " " + entity + " created",
            undefined,
            fresh,
          );
      });
      return events.length
        ? { ...next, auditLog: [...(d.auditLog || []), ...events] }
        : next;
    });
  };
  const filteredContacts = db.contacts.filter((c) => {
    const companyName = db.companies.find((item) => item.id === c.companyId)?.name || "";
    const searchable = [
      c.firstName, c.lastName, c.email, c.phone, ...(c.phoneNumbers || []),
      c.designation, companyName, c.title, c.city, c.state, c.address,
      c.contactType, c.seniorityLevel, c.socialProfile, c.description, c.birthday,
      ...(c.tags || []),
    ].join(" ").toLowerCase();
    const tagMatch = !contactTagFilter || (c.tags || []).includes(contactTagFilter);
    const roleMatch = !contactRoleFilter || (c.designation || c.title) === contactRoleFilter;
    return searchable.includes(contactsSearch.trim().toLowerCase()) && tagMatch && roleMatch;
  });
  const contactsPageSizeNumber = Number(contactsPageSize);
  const contactsTotalPages = Math.max(1, Math.ceil(filteredContacts.length / contactsPageSizeNumber));
  const safeContactsPage = Math.min(contactsPage, contactsTotalPages);
  const paginatedContacts = filteredContacts.slice(
    (safeContactsPage - 1) * contactsPageSizeNumber,
    safeContactsPage * contactsPageSizeNumber,
  );
  const companiesSearchTerm = companiesSearch.trim().toLowerCase();
  const filteredCompanies = db.companies.filter((item) =>
    JSON.stringify(item).toLowerCase().includes(companiesSearchTerm),
  );
  const companiesPageSizeNumber = Number(companiesPageSize);
  const companiesTotalPages = Math.max(1, Math.ceil(filteredCompanies.length / companiesPageSizeNumber));
  const safeCompaniesPage = Math.min(companiesPage, companiesTotalPages);
  const paginatedCompanies = filteredCompanies.slice(
    (safeCompaniesPage - 1) * companiesPageSizeNumber,
    safeCompaniesPage * companiesPageSizeNumber,
  );
  const company = (id: string) => db.companies.find((x) => x.id === id);
  const openDeal = (id: string) => {
    const deal = db.deals.find((x) => x.id === id);
    if (!deal) return;
    const pipeline = db.pipelines.find((x) => x.id === deal.pipelineId);
    if (!pipeline) return;
    router.push(dealPath(pipeline, deal));
  };
  const contact = (id: string) => db.contacts.find((x) => x.id === id);
  const product = (id: string) => db.products.find((x) => x.id === id);
  const allSearch = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return [];
    const contacts = db.contacts || [];
    const roles = [...new Set(contacts.map((x) => x.designation || x.title || "").filter(Boolean))];
    const tags = [...new Set([...(db.contactTags || []), ...contacts.flatMap((x) => x.tags || [])])];
    return [
      ...contacts.filter((x) => [x.firstName, x.lastName, x.email, x.phone, ...(x.phoneNumbers || []), x.designation, x.title, x.city, x.state, x.address, x.contactType, x.seniorityLevel, x.socialProfile, x.description, x.birthday, company(x.companyId)?.name, ...(x.tags || [])].filter(Boolean).join(" ").toLowerCase().includes(q))
        .map((x) => ({ type: "Person", name: [x.firstName, x.lastName].filter(Boolean).join(" "), sub: company(x.companyId)?.name || x.email || "", id: x.id })),
      ...db.companies.filter((x) => (x.name + " " + x.industry).toLowerCase().includes(q))
        .map((x) => ({ type: "Company", name: x.name, sub: x.industry, id: x.id })),
      ...roles.filter((role) => role.toLowerCase().includes(q))
        .map((role) => ({ type: "Role", name: role, sub: "Contact designation", id: role })),
      ...tags.filter((tag) => tag.toLowerCase().includes(q))
        .map((tag) => ({ type: "Tag", name: tag, sub: contacts.filter((x) => (x.tags || []).includes(tag)).length + " contacts", id: tag })),
      ...db.deals.filter((x) => x.name.toLowerCase().includes(q))
        .map((x) => ({ type: "Deal", name: x.name, sub: company(x.companyId)?.name || "", id: x.id })),
      ...db.products.filter((x) => x.name.toLowerCase().includes(q))
        .map((x) => ({ type: "Product", name: x.name, sub: x.code, id: x.id })),
      ...db.tasks.filter((x) => x.title.toLowerCase().includes(q))
        .map((x) => ({ type: "Task", name: x.title, sub: x.dueDate, id: x.id })),
    ].slice(0, 15);
  }, [query, db]);
  const openCreate = (type: string, stage?: Stage) => {
    if (type === "Task") {
      router.push("/new-tasks");
      return;
    }
    if (type === "Contact") {
      router.push("/contacts/new");
      return;
    }
    if (type === "Company") {
      router.push("/companies/new");
      return;
    }
    if (type === "Deal") {
      const pipeline = currentPipeline || db.pipelines[0];
      if (!pipeline) {
        sonnerToast.error("Create a pipeline before adding a deal.");
        return;
      }
      router.push(
        "/pipelines/new-deal?pipeline=" +
          encodeURIComponent(slugify(pipeline.name)) +
          (stage ? "&stage=" + encodeURIComponent(stage) : ""),
      );
      return;
    }
    if (type === "Pipeline" && db.pipelines.length >= 2) {
      sonnerToast.error("A maximum of two pipelines is allowed.");
      return;
    }
    setModal({ type });
  };
  const openPipelineActions = (pipeline: Pipeline) => {
    setPipelineAction(pipeline);
    setPipelineActionOpen(true);
    setPipelineEditName(pipeline.name);
    setPipelineDeleteText("");
  };
  const renamePipeline = () => {
    if (!pipelineAction) return;
    const name = pipelineEditName.trim();
    if (!name) {
      sonnerToast.error("Please enter a pipeline name.");
      return;
    }
    if (
      db.pipelines.some(
        (p) =>
          p.id !== pipelineAction.id &&
          p.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      sonnerToast.error("A pipeline with this name already exists.");
      return;
    }
    setDb((d) => ({
      ...d,
      pipelines: d.pipelines.map((p) =>
        p.id === pipelineAction.id ? { ...p, name } : p,
      ),
      auditLog: [
        ...(d.auditLog || []),
        {
          id: uid(),
          at: new Date().toISOString(),
          entity: "Pipeline",
          action: "updated",
          recordId: pipelineAction.id,
          title: name,
          details:
            "Pipeline renamed from " + pipelineAction.name + " to " + name,
          before: { ...pipelineAction },
          after: { ...pipelineAction, name },
        },
      ],
    }));
    if (activePipeline === pipelineAction.name) setActivePipeline(name);
    setPipelineActionOpen(false);
    setPipelineAction(null);
    setToast("Pipeline renamed");
  };
  const requestPipelineDelete = () => {
    setPipelineActionOpen(false);
    setPipelineDeleteText("");
    setPipelineDeleteOpen(true);
  };
  const deletePipeline = () => {
    if (!pipelineAction) return;
    const expected = "I want to delete " + pipelineAction.name;
    if (pipelineDeleteText !== expected) {
      sonnerToast.error(
        "The confirmation text does not match. Please enter it exactly, including capitalization.",
      );
      return;
    }
    if (db.pipelines.length <= 1) {
      sonnerToast.error("CRM-X must have at least one pipeline.");
      return;
    }
    const pipelineId = pipelineAction.id;
    const dealIds = db.deals
      .filter((d) => d.pipelineId === pipelineId)
      .map((d) => d.id);
    setDb((d) => ({
      ...d,
      pipelines: d.pipelines.filter((p) => p.id !== pipelineId),
      deals: d.deals.filter((deal) => deal.pipelineId !== pipelineId),
      dealNotes: (d.dealNotes || []).filter(
        (note: any) => !dealIds.includes(note.dealId),
      ),
      auditLog: (d.auditLog || []).filter(
        (e) =>
          !(e.entity === "Pipeline" && e.recordId === pipelineId) &&
          !(e.entity === "Deal" && dealIds.includes(e.recordId)) &&
          e.before?.pipelineId !== pipelineId &&
          e.after?.pipelineId !== pipelineId,
      ),
    }));
    if (activePipeline === pipelineAction.name) {
      const fallback = db.pipelines.find((p) => p.id !== pipelineId);
      setActivePipeline(fallback?.name || "");
    }
    setPipelineDeleteOpen(false);
    setPipelineActionOpen(false);
    setPipelineAction(null);
    setToast("Pipeline and its related deals deleted");
  };
  const save = (type: string, item: any) => {
    if (type === "Pipeline") {
      if (db.pipelines.length >= 2) {
        sonnerToast.error("A maximum of two pipelines is allowed.");
        return;
      }
      const name = String(item.name || "").trim();
      if (!name) {
        sonnerToast.error("Please enter a pipeline name.");
        return;
      }
      if (
        db.pipelines.some((p) => p.name.toLowerCase() === name.toLowerCase())
      ) {
        sonnerToast.error("A pipeline with this name already exists.");
        return;
      }
      const pipeline = { id: uid(), name, stages: [...stages] };
      setDb((d) => ({
        ...d,
        pipelines: [...d.pipelines, pipeline],
        auditLog: [
          ...(d.auditLog || []),
          {
            id: uid(),
            at: new Date().toISOString(),
            entity: "Pipeline",
            action: "created",
            recordId: pipeline.id,
            title: name,
            details: "Pipeline created",
            after: { ...pipeline },
          },
        ],
      }));
      setActivePipeline(name);
      setModal(null);
      setToast("Pipeline created");
      return;
    }
    const key = (
      {
        Company: "companies",
        Contact: "contacts",
        Product: "products",
        Deal: "deals",
        Task: "tasks",
      } as any
    )[type] as keyof DB;
    const list = (db as any)[key] as any[];
    const id = item.id || uid();
    const next = {
      ...item,
      id,
      ...(type === "Contact" || type === "Company" ? { tags: Array.isArray(item.tags) ? item.tags : [] } : {}),
      ...(type === "Deal"
        ? {
            pipelineId:
              item.pipelineId || currentPipeline?.id || db.pipelines[0]?.id,
          }
        : {}),
    };
    update(
      key,
      list.some((x) => x.id === id)
        ? list.map((x) => (x.id === id ? next : x))
        : [next, ...list],
    );
    if (type === "Contact" || type === "Company") {
      const mergedTags = [...new Set([...(db.contactTags || []), ...(next.tags || [])].map((tag: string) => tag.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      update("contactTags", mergedTags);
    }
    setModal(null);
    setToast(type + " saved");
  };
  const remove = (type: string, id: string) => {
    const key = (
      {
        Company: "companies",
        Contact: "contacts",
        Product: "products",
        Deal: "deals",
        Task: "tasks",
      } as any
    )[type] as keyof DB;
    update(
      key,
      ((db as any)[key] as any[]).filter((x) => x.id !== id),
    );
    if (type === "Deal")
      setDb((d) => ({
        ...d,
        dealNotes: (d.dealNotes || []).filter(
          (note: any) => note.dealId !== id,
        ),
      }));
    setModal(null);
    setSelectedDeal(null);
    setToast(type + " deleted");
  };
  const nav = [
    ["Pipelines", <PanelsTopLeft size={29} strokeWidth={1.8} />],
    ["Contacts", <ContactRound size={29} strokeWidth={1.8} />],
    ["Companies", <Building2 size={29} strokeWidth={1.8} />],
    ["Products", <ShoppingCart size={29} strokeWidth={1.8} />],
    ["Activities", <CalendarCheck size={29} strokeWidth={1.8} />],
  ] as const;
  const currentPipeline =
    db.pipelines.find((p) => p.name === activePipeline) || db.pipelines[0];
  const pipelineDeals = db.deals.filter(
    (d) => d.pipelineId === currentPipeline?.id,
  );
  const requiredCurrencies = [...new Set(
    pipelineDeals.map((deal) => (deal.currency || "INR").toUpperCase()).filter((currency) => currency !== "INR"),
  )].sort();
  const currencyRequestKey = requiredCurrencies.join(",");
  useEffect(() => {
    let cancelled = false;
    setInrRates({ INR: 1 });
    if (!currencyRequestKey) {
      setExchangeRatesLoading(false);
      return;
    }
    setExchangeRatesLoading(true);
    fetch("/api/exchange-rates?currencies=" + encodeURIComponent(currencyRequestKey), { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load exchange rates.");
        return result.rates as Record<string, number>;
      })
      .then((rates) => {
        if (!cancelled) setInrRates({ INR: 1, ...rates });
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Exchange-rate lookup failed:", error);
          setInrRates({ INR: 1 });
        }
      })
      .finally(() => {
        if (!cancelled) setExchangeRatesLoading(false);
      });
    return () => { cancelled = true; };
  }, [currencyRequestKey]);
  const totalValue = pipelineDeals
    .filter((x) => !["Won", "Lost"].includes(x.stage))
    .reduce((s, x) => s + x.value, 0);
  const dueTasks = db.tasks.filter(
    (x) => x.status !== "Completed" && x.dueDate <= today,
  ).length;
  const headerDueTasks = headerBootstrap?.dueTasks ?? dueTasks;
  const headerBrandName = headerBootstrap?.brand || (ready ? db.brand || "" : "");
  const latestSaveEvent = (db.auditLog || [])[0];
  const saveActionLabel = latestSaveEvent
    ? latestSaveEvent.action === "created"
      ? "Creating"
      : latestSaveEvent.action === "updated" || latestSaveEvent.action === "stage_changed" || latestSaveEvent.action === "status_changed"
        ? "Updating"
        : latestSaveEvent.action === "deleted" || latestSaveEvent.action === "activity_deleted"
          ? "Deleting"
          : "Saving"
    : "Saving";
  const headerStatus = !ready
    ? "Loading workspace..."
    : faviconUploading
      ? "Uploading favicon..."
      : backupBusy
        ? reportMode === "sales-control"
          ? "Generating sales report..."
          : importCandidate
            ? "Restoring backup..."
            : "Preparing backup..."
        : exchangeRatesLoading
          ? "Updating exchange rates..."
          : isSaving
            ? saveStatusLabel
            : "";
  const sortedLogs = [...(db.auditLog || [])].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
  const normalizedLogsSearch = logsSearch.trim().toLowerCase();
  const matchingCompanyIds = db.companies
    .filter((c) => c.name.toLowerCase().includes(normalizedLogsSearch))
    .map((c) => c.id);
  const matchingContactIds = db.contacts
    .filter((c) =>
      (c.firstName + " " + c.lastName)
        .toLowerCase()
        .includes(normalizedLogsSearch),
    )
    .map((c) => c.id);
  const filteredLogs = normalizedLogsSearch
    ? sortedLogs.filter((log) => {
        const snapshots = [log.before, log.after].filter(Boolean) as any[];
        const relatedCompanyIds = new Set<string>();
        const relatedContactIds = new Set<string>();
        snapshots.forEach((record) => {
          if (record.companyId) relatedCompanyIds.add(record.companyId);
          (record.contactIds || []).forEach((id: string) =>
            relatedContactIds.add(id),
          );
          if (record.contactId) relatedContactIds.add(record.contactId);
        });
        if (log.entity === "Company") relatedCompanyIds.add(log.recordId);
        if (log.entity === "Contact") relatedContactIds.add(log.recordId);
        const note = log.noteId
          ? (db.companyNotes || []).find(
              (item: CompanyNote) => item.id === log.noteId,
            )
          : null;
        const dealNote = log.noteId
          ? (db.dealNotes || []).find((item: any) => item.id === log.noteId)
          : null;
        if (note) relatedCompanyIds.add(note.companyId);
        if (dealNote) {
          const linkedDeal = db.deals.find((d) => d.id === dealNote.dealId);
          if (linkedDeal?.companyId)
            relatedCompanyIds.add(linkedDeal.companyId);
        }
        const relatedCompanyNames = [...relatedCompanyIds]
          .map((id) => db.companies.find((c) => c.id === id)?.name || "")
          .join(" ");
        const relatedContactNames = [...relatedContactIds]
          .map((id) => db.contacts.find((c) => c.id === id))
          .filter(Boolean)
          .map((c) => c!.firstName + " " + c!.lastName)
          .join(" ");
        const text = [
          log.title,
          log.details,
          log.entity,
          relatedCompanyNames,
          relatedContactNames,
        ]
          .join(" ")
          .toLowerCase();
        return (
          text.includes(normalizedLogsSearch) ||
          matchingCompanyIds.some((id) => relatedCompanyIds.has(id)) ||
          matchingContactIds.some((id) => relatedContactIds.has(id))
        );
      })
    : sortedLogs;
  const logsTotalPages = Math.max(
    1,
    Math.ceil(filteredLogs.length / Number(logsPageSize)),
  );
  const currentLogsPage = Math.min(logsPage, logsTotalPages);
  const visibleLogs = filteredLogs.slice(
    (currentLogsPage - 1) * Number(logsPageSize),
    currentLogsPage * Number(logsPageSize),
  );
  const filteredTasks = db.tasks.filter(
    (t) =>
      taskFilter === "All tasks" ||
      (taskFilter === "Completed"
        ? t.status === "Completed"
        : taskFilter === "Overdue"
          ? t.status !== "Completed" && t.dueDate < today
          : t.status !== "Completed"),
  );
  const selected = db.deals.find((x) => x.id === selectedDeal);

  if (!localFolderReady) {
    const unsupported = typeof window !== "undefined" && !("showDirectoryPicker" in window);
    return (
      <main className="min-h-screen flex items-center justify-center px-5 py-10" style={{ background: "var(--background)", color: "var(--foreground)" }}>
        <section className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border"><FolderOpen size={27} /></div>
            <p className="text-xs tracking-[0.18em] text-muted-foreground">CRM-X · FIRST-TIME SETUP</p>
            <h1 className="text-2xl font-semibold tracking-tight">Choose your local storage</h1>
            <p className="text-sm text-muted-foreground">CRM-X keeps a readable copy of your workspace on this computer. Select a folder to continue.</p>
          </div>
          {localFolderError ? <div className="rounded-md border p-3 text-sm">{localFolderError}</div> : null}
          {unsupported ? <div className="rounded-md border p-3 text-sm">This browser does not support direct local-folder access. Open CRM-X in a recent version of Chrome or Edge on desktop.</div> : null}
          <Button className="w-full" disabled={localFolderBusy || unsupported} onClick={localFolderHandle ? reconnectSelectedFolder : selectLocalFolder}>
            {localFolderBusy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <FolderOpen className="mr-2 h-4 w-4" />}
            {localFolderHandle ? "Reconnect selected folder" : "Select local folder"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Local folder access is required. CRM-X will not open without it.</p>
        </section>
      </main>
    );
  }

  return (
    <div
      className={`app ${db.theme}`}
    >
      <header className="topbar">
        <Button className="hamburger" onClick={() => setMobileNav(!mobileNav)}>
          ☰
        </Button>
        <Button className="brand" onClick={() => navigate("Pipelines")}>
          {faviconExists ? <img className="brandmark-image" src={"/api/favicon?v=" + faviconVersion} alt="" onError={() => setFaviconExists(false)} /> : <span className="brandmark">x</span>}
          <b suppressHydrationWarning>{headerBrandName}</b>
        </Button>
        <Input
          className="global-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search records..."
        />
        {query && <Button onClick={() => setQuery("")}>×</Button>}
        {query && (
          <div className="search-results">
            {allSearch.length ? (
              allSearch.map((r) => (
                <Button
                  key={r.type + r.id}
                  onClick={() => {
                    setQuery("");
                    if (r.type === "Deal") {
                      openDeal(r.id);
                    } else if (r.type === "Task") {
                      const task = db.tasks.find((item) => item.id === r.id);
                      if (task) router.push(taskPath(task, db));
                    }
                    else if (r.type === "Company") {
                      navigate("Companies");
                      setSelectedCompany(r.id);
                    } else if (r.type === "Person") {
                      const person = db.contacts.find((x) => x.id === r.id);
                      if (person) router.push(contactPath(person, db));
                    } else if (r.type === "Role") {
                      navigate("Contacts");
                      setContactTagFilter("");
                      setContactRoleFilter(r.name);
                      setContactsSearch("");
                    } else if (r.type === "Tag") {
                      navigate("Contacts");
                      setContactRoleFilter("");
                      setContactTagFilter(r.name);
                      setContactsSearch("");
                    } else navigate("Products");
                  }}
                >
                  <span className="result-type">{r.type}</span>
                  <span>
                    <b>{r.name}</b>
                    <small>{r.sub}</small>
                  </span>
                  <span>↗</span>
                </Button>
              ))
            ) : (
              <p>No matching records</p>
            )}
          </div>
        )}

        <div className="top-actions">
          {headerStatus && (
            <span className="header-process-status" role="status" aria-live="polite">
              <span className="header-process-topline">
                <span className="header-process-label">{headerStatus}</span>
                <span className="save-status is-active" aria-hidden="true">
                  <LoaderCircle size={16} strokeWidth={2} />
                </span>
              </span>
              <span className="header-progress-percent">
                {Math.max(0, Math.min(100, headerProgress ?? 0))}%
              </span>
            </span>
          )}
          <Button
            className="icon-btn notification-button"
            title="Notifications"
            aria-label={`Notifications${headerDueTasks > 0 ? `, ${headerDueTasks} due` : ""}`}
            suppressHydrationWarning
            onClick={() => setModal({ type: "Notifications" })}
          >
            <Bell size={20} strokeWidth={1.9} />
            <sup className="notification-count" hidden={headerDueTasks <= 0} suppressHydrationWarning>
              {headerDueTasks > 99 ? "99+" : headerDueTasks}
            </sup>
          </Button>
          <Button
            className="add-button"
            onClick={() => openCreate("Quick create")}
          >
            ＋ <span>Create</span>
          </Button>
          <Button className="avatar" onClick={() => navigate("Settings")}>
            H
          </Button>
        </div>
      </header>
      <div className="workspace">
        <aside className={`sidebar ${mobileNav ? "show" : ""}`}>
          <div className="side-label">WORKSPACE</div>
          {nav.map(([n, ic]) => (
            <Button
              key={n}
              className={page === n ? "navitem active" : "navitem"}
              onClick={() => {
                navigate(n);
                setMobileNav(false);
                setSelectedCompany(null);
                setSelectedDeal(null);
              }}
            >
              <span className="nav-icon">{ic}</span>
              <span className="nav-label">{n}</span>
              {n === "Activities" && dueTasks > 0 && <em>{dueTasks}</em>}
            </Button>
          ))}
          <div className="sidebar-nav-divider" />
          <Button
            className={page === "All logs" ? "navitem active" : "navitem"}
            onClick={() => {
              navigate("All logs");
              setMobileNav(false);
              setSelectedCompany(null);
              setSelectedDeal(null);
            }}
          >
            <span className="nav-icon"><ChartNoAxesCombined size={29} strokeWidth={1.8} /></span>
            <span className="nav-label">All logs</span>
          </Button>
          <Button
            className={page === "Settings" ? "navitem active" : "navitem"}
            onClick={() => {
              navigate("Settings");
              setMobileNav(false);
              setSelectedCompany(null);
              setSelectedDeal(null);
            }}
          >
            <span className="nav-icon"><Settings2 size={29} strokeWidth={1.8} /></span>
            <span className="nav-label">Settings</span>
          </Button>
        </aside>
        <main className="main">
          {!ready ? (
            <PageSkeleton page={children ? "Deal" : page} />
          ) : children ? (
            React.isValidElement(children) ? (
              React.cloneElement(children as React.ReactElement<any>, {
                db,
                workspaceDb: db,
                onSaveContact: async (contactRecord: Contact) => {
                  const exists = db.contacts.some((item) => item.id === contactRecord.id);
                  const next: DB = {
                    ...db,
                    contacts: exists
                      ? db.contacts.map((item) => item.id === contactRecord.id ? contactRecord : item)
                      : [contactRecord, ...db.contacts],
                    contactTags: [...new Set([...(db.contactTags || []), ...(contactRecord.tags || [])].map((tag) => tag.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
                    auditLog: [
                      {
                        id: uid(),
                        at: new Date().toISOString(),
                        entity: "Contact",
                        action: exists ? "updated" : "created",
                        recordId: contactRecord.id,
                        title: [contactRecord.firstName, contactRecord.lastName].filter(Boolean).join(" "),
                        details: exists ? "Contact details updated." : "Contact created.",
                        after: { ...contactRecord },
                      },
                      ...(db.auditLog || []),
                    ],
                  };
                  const localRecoveryRevision = await savePendingWorkspace(next);
                  const saveTask = workspaceSaveQueue.then(async () => {
                    const response = await localCrmDataRequest("/api/crm-data", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ contact: contactRecord }),
                    });
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || "Local folder save failed");
                    if (Array.isArray(result.contacts)) next.contacts = result.contacts;
                    if (Array.isArray(result.contactTags)) next.contactTags = result.contactTags;
                    if (result.auditEvent) next.auditLog = [result.auditEvent, ...(db.auditLog || [])];
                  });
                  workspaceSaveQueue = saveTask.then(() => undefined, () => undefined);
                  await trackSave(saveTask);
                  await clearPendingWorkspace(localRecoveryRevision);
                  skipAutoSaveRef.current = next;
                  cachedWorkspace = next;
                  setDb(next);
                  router.push(contactPath(contactRecord, next));
                },
                onSaveCompany: async (companyRecord: Company) => {
                  const exists = db.companies.some((item) => item.id === companyRecord.id);
                  const linkedContactIds = Array.isArray(companyRecord.contactIds) ? companyRecord.contactIds : [];
                  const next: DB = {
                    ...db,
                    companies: exists
                      ? db.companies.map((item) => item.id === companyRecord.id ? companyRecord : item)
                      : [companyRecord, ...db.companies],
                    contacts: db.contacts.map((item) => linkedContactIds.includes(item.id) ? { ...item, companyId: companyRecord.id } : item),
                    contactTags: [...new Set([...(db.contactTags || []), ...(companyRecord.tags || [])].map((tag) => tag.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
                    auditLog: [{
                      id: uid(), at: new Date().toISOString(), entity: "Company",
                      action: exists ? "updated" : "created", recordId: companyRecord.id,
                      title: companyRecord.name, details: exists ? "Company details updated." : "Company created.",
                      after: { ...companyRecord },
                    }, ...(db.auditLog || [])],
                  };
                  const revision = await savePendingWorkspace(next);
                  const saveTask = workspaceSaveQueue.then(async () => {
                    const response = await localCrmDataRequest("/api/crm-data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || "Local folder save failed");
                  });
                  workspaceSaveQueue = saveTask.then(() => undefined, () => undefined);
                  await trackSave(saveTask);
                  await clearPendingWorkspace(revision);
                  skipAutoSaveRef.current = next;
                  cachedWorkspace = next;
                  setDb(next);
                },
                onCreateDeal: async (deal: Deal) => {
                  setSaveStatusLabel("Updating Deal...");
                  const next = {
                    ...db,
                    deals: [deal, ...db.deals],
                    auditLog: [
                      {
                        id: uid(),
                        at: new Date().toISOString(),
                        entity: "Deal" as const,
                        action: "created" as const,
                        recordId: deal.id,
                        title: deal.name,
                        details:
                          "Deal created · Company: " +
                          (db.companies.find((c) => c.id === deal.companyId)
                            ?.name || "No company linked"),
                        after: { ...deal },
                      },
                      ...(db.auditLog || []),
                    ],
                  };
                  const localRecoveryRevision = await savePendingWorkspace(next);
                  const saveTask = workspaceSaveQueue.then(async () => {
                    const response = await localCrmDataRequest("/api/crm-data", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(next),
                    });
                    const result = await response.json();
                    if (!response.ok)
                      throw new Error(result.error || "Local folder save failed");
                  });
                  workspaceSaveQueue = saveTask.then(
                    () => undefined,
                    () => undefined,
                  );
                  await trackSave(saveTask);
                  await clearPendingWorkspace(localRecoveryRevision);
                  skipAutoSaveRef.current = next;
                  cachedWorkspace = next;
                  setDb(next);
                  const p = next.pipelines.find(
                    (item) => item.id === deal.pipelineId,
                  );
                  if (p) setActivePipeline(p.name);
                  return deal.id;
                },
                onWorkspaceUpdate: async (next: DB, dealId: string) => {
                  setSaveStatusLabel("Updating Deal...");
                  await savePendingWorkspace(next);
                  const saveTask = workspaceSaveQueue.then(async () => {
                    const response = await localCrmDataRequest("/api/crm-data", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(next),
                    });
                    const result = await response.json();
                    if (!response.ok)
                      throw new Error(result.error || "Local folder save failed");
                  });
                  workspaceSaveQueue = saveTask.then(
                    () => undefined,
                    () => undefined,
                  );
                  await trackSave(saveTask);
                  skipAutoSaveRef.current = next;
                  cachedWorkspace = next;
                  setDb(next);
                  const updatedDeal = next.deals.find(
                    (item) => item.id === dealId,
                  );
                  const updatedPipeline = next.pipelines.find(
                    (p) => p.id === updatedDeal?.pipelineId,
                  );
                  if (updatedPipeline) setActivePipeline(updatedPipeline.name);
                },
                onSaveTask: (task: Task) => {
                  save("Task", task);
                  router.push(taskPath(task, db));
                },
                onDeleteTask: (id: string) => {
                  remove("Task", id);
                  router.push("/activities");
                },
              })
            ) : (
              children
            )
          ) : (
            <>
              {page === "Pipelines" && (
                <>
                  <div className="page-head">
                    <div>
                      <div className="eyebrow">SALES WORKSPACE</div>
                      <h1>Pipelines</h1>
                      <p>Track deals and keep every opportunity moving.</p>
                    </div>
                    <Button
                      className="primary pipeline-add-deal-button"
                      onClick={() => openCreate("Deal")}
                    >
                      ＋ Add deal
                    </Button>
                  </div>
                  <div className="stats">
                    <Card>
                      <span>Open pipeline value</span>
                      <b>{money(totalValue)}</b>
                      <small>Across active deals</small>
                    </Card>
                    <Card>
                      <span>Open deals</span>
                      <b>
                        {
                          pipelineDeals.filter(
                            (x) => !["Won", "Lost"].includes(x.stage),
                          ).length
                        }
                      </b>
                      <small>In progress</small>
                    </Card>
                    <Card>
                      <span>Won deals</span>
                      <b>
                        {pipelineDeals.filter((x) => x.stage === "Won").length}
                      </b>
                      <small>Closed successfully</small>
                    </Card>
                    <Card>
                      <span>Overdue tasks</span>
                      <b>{dueTasks}</b>
                      <small>Need attention</small>
                    </Card>
                  </div>
                  <div className="toolbar">
                    <Tabs
                      value={activePipeline}
                      onValueChange={(name) => setActivePipeline(name)}
                    >
                      <TabsList className="pipeline-tabs">
                        {db.pipelines.map((p) => (
                          <TabsTrigger
                            key={p.id}
                            value={p.name}
                            onDoubleClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              openPipelineActions(p);
                            }}
                            className="pipeline-tab"
                            title="Double-click to edit or delete this pipeline"
                          >
                            {p.name}
                          </TabsTrigger>
                        ))}
                        {db.pipelines.length < 2 && (
                          <Button
                            className="tab-add"
                            title="Add a new pipeline"
                            onClick={() => openCreate("Pipeline")}
                          >
                            ＋
                          </Button>
                        )}
                      </TabsList>
                    </Tabs>
                    <div className="toolbar-right">
                      <span className="muted">
                        {pipelineDeals.length} deals
                      </span>
                    </div>
                  </div>
                  <p className="pipeline-edit-hint mb-4">
                    Double-click a pipeline name to edit or delete it.
                  </p>
                  <PipelineKanban
                    stages={currentPipeline?.stages || stages}
                    deals={pipelineDeals}
                    companyName={(id) => company(id)?.name || ""}
                    contactInitials={(id) => {
                      const c = contact(id);
                      return c
                        ? {
                            label: c.firstName + " " + c.lastName,
                            initials: initials(c.firstName + " " + c.lastName),
                          }
                        : null;
                    }}
                    money={(value, currency) => formatDealCurrency(value, currency || "INR")}
                    inrRates={inrRates}
                    ratesLoading={exchangeRatesLoading}
                    isExternalOwner={(owner) =>
                      (db.users || []).findIndex(
                        (user) => user.id === owner || user.fullName === owner,
                      ) > 0
                    }
                    onOpenDeal={openDeal}
                    onEditDeal={(deal) =>
                      setModal({ type: "Deal", item: deal })
                    }
                    onAddDeal={(stage) => openCreate("Deal", stage as Stage)}
                    onCommit={(items) => {
                      const ordered = (
                        currentPipeline?.stages || stages
                      ).flatMap((stage) =>
                        (items[stage] || [])
                          .map((id) => db.deals.find((deal) => deal.id === id))
                          .filter((deal): deal is Deal => !!deal)
                          .map((deal) => ({ ...deal, stage })),
                      );
                      update("deals", [
                        ...db.deals.filter(
                          (deal) => deal.pipelineId !== currentPipeline?.id,
                        ),
                        ...ordered,
                      ]);
                    }}
                  />
                </>
              )}
              {page === "Contacts" && (
                <>
                  <div className="page-head">
                    <div>
                      <div className="eyebrow">RELATIONSHIPS</div>
                      <h1>{contactTagFilter ? "Contacts · " + contactTagFilter : contactRoleFilter ? "Contacts · " + contactRoleFilter : "Contacts"}</h1>
                      <p>{contactTagFilter ? "People assigned this tag." : contactRoleFilter ? "People with this designation." : "People connected to your customer accounts."}</p>
                    </div>
                    <Button
                      className="primary"
                      onClick={() => router.push("/contacts/new")}
                    >
                      ＋ Add contact
                    </Button>
                  </div>
                  <div className="list-toolbar">
                    <span>{filteredContacts.length} contacts</span>
                    <Input
                      className="contacts-search"
                      placeholder="Search contacts..."
                      value={contactsSearch}
                      onChange={(e) => { setContactsSearch(e.target.value); setContactsPage(1); }}
                      aria-label="Search contacts by name, designation, company, city, state, email or phone"
                    />
                  </div>
                  <div className="table-wrap contacts-table-wrap">
                    <Table className="contacts-table">
                      <TableHeader>
                        <TableRow>
                          <TableHead>NAME</TableHead>
                          <TableHead>DESIGNATION</TableHead>
                          <TableHead>COMPANY</TableHead>
                          <TableHead>CITY</TableHead>
                          <TableHead>EMAIL ID</TableHead>
                          <TableHead>PHONE NUMBER</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedContacts
                          .map((c) => {
                            const companyName = company(c.companyId)?.name || "";
                            const primaryPhone = c.phoneNumbers?.[0] || c.phone || "";
                            const contactName = [c.firstName, c.lastName].filter(Boolean).join(" ");
                            return (
                              <TableRow key={c.id}>
                                <TableCell><div className="person-cell"><span className="person-avatar">{initials(contactName)}</span><button type="button" className="contact-name-link contact-table-truncate" title={contactName} onClick={() => router.push(contactPath(c, db))}>{contactName}</button></div></TableCell>
                                <TableCell><span className="contact-table-truncate" title={c.designation || c.title || ""}>{c.designation || c.title || "—"}</span></TableCell>
                                <TableCell><span className="contact-table-truncate" title={companyName}>{companyName || "—"}</span></TableCell>
                                <TableCell><span className="contact-table-truncate" title={c.city || ""}>{c.city || "—"}</span></TableCell>
                                <TableCell>{c.email ? <button type="button" className="contact-table-link contact-table-truncate" title="Click to copy email ID" onClick={() => copyContactEmail(c.email)}>{c.email}</button> : "—"}</TableCell>
                                <TableCell>{primaryPhone ? <button type="button" className="contact-table-phone contact-table-truncate" title={primaryPhone} onClick={() => activateContactPhone(primaryPhone)}>{primaryPhone}</button> : "—"}</TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="contacts-pagination">
                    <span>Showing {filteredContacts.length ? (safeContactsPage - 1) * contactsPageSizeNumber + 1 : 0}–{Math.min(safeContactsPage * contactsPageSizeNumber, filteredContacts.length)} of {filteredContacts.length}</span>
                    <div className="logs-page-size contacts-page-size">
                      <label htmlFor="contacts-page-size">Contacts per page</label>
                      <Select
                        value={contactsPageSize}
                        onValueChange={(v) => {
                          setContactsPageSize(v);
                          setContactsPage(1);
                        }}
                      >
                        <SelectTrigger id="contacts-page-size" className="logs-size-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["10", "25", "50", "100"].map((v) => (
                            <SelectItem key={v} value={v}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="contacts-pagination-actions">
                      <Button type="button" variant="outline" disabled={safeContactsPage <= 1} onClick={() => setContactsPage((current) => Math.max(1, current - 1))}>Previous</Button>
                      <span>Page {safeContactsPage} of {contactsTotalPages}</span>
                      <Button type="button" variant="outline" disabled={safeContactsPage >= contactsTotalPages} onClick={() => setContactsPage((current) => Math.min(contactsTotalPages, current + 1))}>Next</Button>
                    </div>
                  </div>
                </>
              )}
              {page === "Companies" && (
                <>
                  {selectedCompany ? (
                    <CompanyDetail
                      id={selectedCompany}
                      db={db}
                      onBack={() => setSelectedCompany(null)}
                      onTask={() =>
                        setModal({
                          type: "Task",
                          item: { companyId: selectedCompany },
                        })
                      }
                      onDeal={(id) => openDeal(id)}
                      onUpdateCompany={(companyRecord) => setDb((d) => ({ ...d, companies: d.companies.map((item) => item.id === companyRecord.id ? companyRecord : item), contacts: d.contacts.map((p) => p.companyId === companyRecord.id || (companyRecord.contactIds || []).includes(p.id) ? { ...p, companyId: (companyRecord.contactIds || []).includes(p.id) ? companyRecord.id : "" } : p), contactTags: [...new Set([...(d.contactTags || []), ...(companyRecord.tags || [])])].sort((a,b)=>a.localeCompare(b)) }))}
                      onAddNote={(note) =>
                        setDb((d) => {
                          const company = d.companies.find(
                            (c) => c.id === note.companyId,
                          );
                          const event: AuditEvent = {
                            id: uid(),
                            at: note.at,
                            entity: "Company",
                            action: "activity_added",
                            recordId: note.companyId,
                            title: company?.name || "Company",
                            details: note.text || "Comment added",
                            noteId: note.id,
                          };
                          return {
                            ...d,
                            companyNotes: [note, ...(d.companyNotes || [])],
                            auditLog: [event, ...(d.auditLog || [])],
                          };
                        })
                      }
                      onDeleteNote={(noteId) => {
                        setLogsPage(1);
                        setDb((d) => {
                          const note = (d.companyNotes || []).find(
                            (n) => n.id === noteId,
                          );
                          if (!note) return d;
                          const company = d.companies.find(
                            (c) => c.id === note.companyId,
                          );
                          const attachmentCount = Array.isArray(
                            note.attachments,
                          )
                            ? note.attachments.length
                            : Array.isArray(note.images)
                              ? note.images.length
                              : 0;
                          const attachmentText = attachmentCount
                            ? " · " + attachmentCount + " attachment(s)"
                            : "";
                          const event: AuditEvent = {
                            id: uid(),
                            at: new Date().toISOString(),
                            entity: "Company",
                            action: "activity_deleted",
                            recordId: note.companyId,
                            title: company?.name || "Company",
                            details:
                              "Company activity deleted: " +
                              (note.text?.trim() ||
                                "Attachment-only activity") +
                              attachmentText,
                          };
                          return {
                            ...d,
                            companyNotes: (d.companyNotes || []).filter(
                              (n) => n.id !== noteId,
                            ),
                            auditLog: [event, ...(d.auditLog || [])],
                          };
                        });
                      }}
                    />
                  ) : (
                    <>
                      <div className="page-head">
                        <div>
                          <div className="eyebrow">ACCOUNTS</div>
                          <h1>Companies</h1>
                          <p>
                            Manage customer accounts and related opportunities.
                          </p>
                        </div>
                        <Button
                          className="primary"
                          onClick={() => openCreate("Company")}
                        >
                          ＋ Add company
                        </Button>
                      </div>
                      <div className="list-toolbar">
                        <span>{filteredCompanies.length} companies</span>
                        <Input
                          className="contacts-search"
                          placeholder="Search companies..."
                          value={companiesSearch}
                          onChange={(e) => { setCompaniesSearch(e.target.value); setCompaniesPage(1); }}
                          aria-label="Search company records"
                        />
                      </div>
                      <div className="table-wrap contacts-table-wrap">
                        <Table className="contacts-table">
                          <TableHeader>
                            <TableRow>
                              <TableHead>COMPANY</TableHead>
                              <TableHead>INDUSTRY</TableHead>
                              <TableHead>CITY</TableHead>
                              <TableHead>WEBSITE</TableHead>
                              <TableHead>PHONE NUMBER</TableHead>
                              <TableHead>CONTACTS</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {paginatedCompanies.map((c) => (
                              <TableRow key={c.id}>
                                <TableCell>
                                  <div className="person-cell">
                                    <span className="person-avatar">{initials(c.name)}</span>
                                    <button type="button" className="contact-name-link contact-table-truncate" title={c.name} onClick={() => setSelectedCompany(c.id)}>{c.name}</button>
                                  </div>
                                </TableCell>
                                <TableCell><span className="contact-table-truncate" title={c.industry || ""}>{c.industry || "—"}</span></TableCell>
                                <TableCell><span className="contact-table-truncate" title={c.city || ""}>{c.city || "—"}</span></TableCell>
                                <TableCell>{c.website ? <a className="contact-table-link contact-table-truncate" href={/^https?:\/\//i.test(c.website) ? c.website : "https://" + c.website} target="_blank" rel="noreferrer" title={c.website} onClick={(e) => e.stopPropagation()}>{c.website}</a> : "—"}</TableCell>
                                <TableCell>{c.phone ? <button type="button" className="contact-table-phone contact-table-truncate" title={c.phone} onClick={() => activateContactPhone(c.phone)}>{c.phone}</button> : "—"}</TableCell>
                                <TableCell>{db.contacts.filter((person) => person.companyId === c.id).length}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="contacts-pagination">
                        <span>Showing {filteredCompanies.length ? (safeCompaniesPage - 1) * companiesPageSizeNumber + 1 : 0}–{Math.min(safeCompaniesPage * companiesPageSizeNumber, filteredCompanies.length)} of {filteredCompanies.length}</span>
                        <div className="logs-page-size contacts-page-size">
                          <label htmlFor="companies-page-size">Companies per page</label>
                          <Select
                            value={companiesPageSize}
                            onValueChange={(v) => { setCompaniesPageSize(v); setCompaniesPage(1); }}
                          >
                            <SelectTrigger id="companies-page-size" className="logs-size-select">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {["10", "25", "50", "100"].map((v) => (
                                <SelectItem key={v} value={v}>{v}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="contacts-pagination-actions">
                          <Button type="button" variant="outline" disabled={safeCompaniesPage <= 1} onClick={() => setCompaniesPage((current) => Math.max(1, current - 1))}>Previous</Button>
                          <span>Page {safeCompaniesPage} of {companiesTotalPages}</span>
                          <Button type="button" variant="outline" disabled={safeCompaniesPage >= companiesTotalPages} onClick={() => setCompaniesPage((current) => Math.min(companiesTotalPages, current + 1))}>Next</Button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
              {page === "Products" && (
                <>
                  <div className="page-head">
                    <div>
                      <div className="eyebrow">CATALOGUE</div>
                      <h1>Products</h1>
                      <p>Products and solutions you offer to customers.</p>
                    </div>
                    <Button
                      className="primary"
                      onClick={() => openCreate("Product")}
                    >
                      ＋ Add product
                    </Button>
                  </div>
                  <div className="product-grid">
                    {db.products.map((p) => (
                      <Card className="product-card" key={p.id}>
                        <div className="product-icon">◇</div>
                        <Button
                          className="row-action"
                          onClick={() => setModal({ type: "Product", item: p })}
                        >
                          ···
                        </Button>
                        <span className="product-code">{p.code}</span>
                        <h3>{p.name}</h3>
                        <p>{p.description}</p>
                        <b>{money(p.price)}</b>
                        <small>
                          Used in{" "}
                          {
                            db.deals.filter((d) => d.productIds.includes(p.id))
                              .length
                          }{" "}
                          deals
                        </small>
                      </Card>
                    ))}
                  </div>
                </>
              )}
              {page === "Activities" && (
                <>
                  <div className="page-head">
                    <div>
                      <div className="eyebrow">FOLLOW THROUGH</div>
                      <h1>Activities</h1>
                      <p>Keep track of the next action for every customer.</p>
                    </div>
                    <Button
                      className="primary"
                      onClick={() => openCreate("Task")}
                    >
                      ＋ Add task
                    </Button>
                  </div>
                  <div className="task-stats">
                    <Button className={taskFilter === "Overdue" ? "selected" : ""} onClick={() => setTaskFilter("Overdue")}>
                      <span>Overdue</span><b>{db.tasks.filter((t) => t.status !== "Completed" && t.dueDate < today).length}</b>
                    </Button>
                    <Button className={taskFilter === "Open" ? "selected" : ""} onClick={() => setTaskFilter("Open")}>
                      <span>Open</span><b>{db.tasks.filter((t) => t.status !== "Completed").length}</b>
                    </Button>
                    <Button className={taskFilter === "All tasks" ? "selected" : ""} onClick={() => setTaskFilter("All tasks")}>
                      <span>Total</span><b>{db.tasks.length}</b>
                    </Button>
                    <Button className={taskFilter === "Completed" ? "selected" : ""} onClick={() => setTaskFilter("Completed")}>
                      <span>Completed</span><b>{db.tasks.filter((t) => t.status === "Completed").length}</b>
                    </Button>
                  </div>
                  <div className="list-toolbar">
                    <span>
                      {taskFilter} · {filteredTasks.length} records
                    </span>
                    <Select value={taskFilter} onValueChange={setTaskFilter}>
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["All tasks", "Open", "Completed", "Overdue"].map(
                          (v) => (
                            <SelectItem key={v} value={v}>
                              {v}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="table-wrap">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TASK</TableHead>
                          <TableHead>DUE DATE</TableHead>
                          <TableHead>STATUS</TableHead>
                          <TableHead>PRIORITY</TableHead>
                          <TableHead>COMPANY</TableHead>
                          <TableHead>CONTACTS</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredTasks.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell>
                              <button type="button" className="task-title-link" onClick={() => router.push(taskPath(t, db))}>{t.title}</button>
                            </TableCell>
                            <TableCell>{t.dueDate}</TableCell>
                            <TableCell>
                              <Select
                                value={t.status}
                                onValueChange={(v) =>
                                  update(
                                    "tasks",
                                    db.tasks.map((x) =>
                                      x.id === t.id
                                        ? { ...x, status: v as Task["status"] }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                <SelectTrigger
                                  className={
                                    "status-select " +
                                    t.status.toLowerCase().replace(" ", "-")
                                  }
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {[
                                    "Not started",
                                    "In progress",
                                    "Completed",
                                    "Deferred",
                                  ].map((v) => (
                                    <SelectItem key={v} value={v}>
                                      {v}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <span className={"task-priority-flag " + t.priority.toLowerCase()} title={t.priority + " priority"} aria-label={t.priority + " priority"} />
                            </TableCell>
                            <TableCell>
                              {company(t.companyId) ? (
                                <button type="button" className="contact-name-link" onClick={() => { setSelectedCompany(t.companyId); setPage("Companies"); }}>
                                  {company(t.companyId)!.name}
                                </button>
                              ) : "—"}
                            </TableCell>
                            <TableCell>
                              {t.contactIds
                                .map((id) => contact(id))
                                .filter(Boolean)
                                .map((c) => (
                                  <button key={c!.id} type="button" className="contact-name-link" onClick={() => router.push(contactPath(c!, db))}>
                                    {c!.firstName + " " + c!.lastName}
                                  </button>
                                ))
                                .reduce((items, button, index) => index === 0 ? [button] : [...items, ", ", button], [] as React.ReactNode[]) || "—"}
                            </TableCell>
                            <TableCell>
                              <Button
                                className="row-action"
                                onClick={() => router.push("/edit-task/" + taskPath(t, db).slice(1))}
                              >
                                ···
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
              {page === "All logs" && (
                <>
                  <div className="page-head">
                    <div>
                      <div className="eyebrow">WORKSPACE HISTORY</div>
                      <h1>All logs</h1>
                      <p>
                        A complete record of changes made in this CRM workspace.
                      </p>
                    </div>
                  </div>
                  <div className="logs-search-wrap">
                    <span className="logs-search-icon">⌕</span>
                    <Input
                      value={logsSearch}
                      onChange={(e) => {
                        setLogsSearch(e.target.value);
                        setLogsPage(1);
                      }}
                      placeholder="Search by company, contact, activity or details..."
                      aria-label="Search all logs"
                    />
                    {logsSearch && (
                      <Button
                        className="logs-search-clear"
                        variant="ghost"
                        onClick={() => {
                          setLogsSearch("");
                          setLogsPage(1);
                        }}
                        aria-label="Clear log search"
                      >
                        ×
                      </Button>
                    )}
                  </div>
                  <div className="list-toolbar logs-toolbar">
                    <span>
                      {filteredLogs.length}{" "}
                      {normalizedLogsSearch ? "matching" : "recorded"}{" "}
                      activities <span className="muted">· Newest first</span>
                    </span>
                    <div className="logs-page-size">
                      <label htmlFor="logs-page-size">Records per page</label>
                      <Select
                        value={logsPageSize}
                        onValueChange={(v) => {
                          setLogsPageSize(v);
                          setLogsPage(1);
                        }}
                      >
                        <SelectTrigger
                          id="logs-page-size"
                          className="logs-size-select"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["10", "25", "50", "100"].map((v) => (
                            <SelectItem key={v} value={v}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="table-wrap all-logs-table-wrap">
                    <Table className="all-logs-table">
                      <TableHeader>
                        <TableRow>
                          <TableHead>DATE &amp; TIME</TableHead>
                          <TableHead>ACTIVITY</TableHead>
                          <TableHead>RECORD</TableHead>
                          <TableHead>TYPE</TableHead>
                          <TableHead>DETAILS</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleLogs.map((log) => (
                          <TableRow
                            key={log.id}
                            className="log-row"
                            onClick={() =>
                              setModal({ type: "Log details", item: log })
                            }
                          >
                            <TableCell>
                              {new Date(log.at).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </TableCell>
                            <TableCell>
                              <b>
                                {log.action === "stage_changed"
                                  ? "Stage changed"
                                  : log.action === "status_changed"
                                    ? "Status changed"
                                    : log.action === "activity_added"
                                      ? log.entity === "Deal"
                                        ? "Deal activity added"
                                        : "Comment added"
                                      : log.action === "activity_deleted"
                                        ? log.entity === "Deal"
                                          ? "Deal activity deleted"
                                          : "Company activity deleted"
                                        : log.action.charAt(0).toUpperCase() +
                                          log.action.slice(1)}
                              </b>
                            </TableCell>
                            <TableCell>{log.title}</TableCell>
                            <TableCell>{log.entity}</TableCell>
                            <TableCell>{log.details}</TableCell>
                            <TableCell>
                              <Button
                                className="row-action"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setModal({ type: "Log details", item: log });
                                }}
                              >
                                View
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {!filteredLogs.length && (
                      <div className="empty-logs">
                        {normalizedLogsSearch
                          ? "No logs match your search."
                          : "No activities have been recorded yet."}
                      </div>
                    )}
                  </div>
                  <div className="logs-pagination">
                    <span>
                      Showing{" "}
                      {filteredLogs.length
                        ? (currentLogsPage - 1) * Number(logsPageSize) + 1
                        : 0}
                      –
                      {Math.min(
                        currentLogsPage * Number(logsPageSize),
                        filteredLogs.length,
                      )}{" "}
                      of {filteredLogs.length}
                    </span>
                    <div>
                      <Button
                        className="outline"
                        disabled={currentLogsPage <= 1}
                        onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <span className="logs-page-count">
                        Page {currentLogsPage} of {logsTotalPages}
                      </span>
                      <Button
                        className="outline"
                        disabled={currentLogsPage >= logsTotalPages}
                        onClick={() =>
                          setLogsPage((p) => Math.min(logsTotalPages, p + 1))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )}
              {page === "Settings" && (
                <>
                  <div className="page-head settings-page-head">
                    <div>
                      <div className="eyebrow">PREFERENCES</div>
                      <h1>Settings</h1>
                      <p>Make the workspace feel like your own.</p>
                    </div>
                  </div>
                  <div className="settings-layout">
                    <Card className="settings-card">
                      <h3>Local Storage</h3>
                      <p>CRM-X always maintains a readable copy of your workspace in this folder, whether or not a database is connected.</p>
                      <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                        <div className="min-w-0">
                          <b className="block truncate">{localFolderHandle?.name || "Local folder connected"}</b>
                          <span className="text-xs text-muted-foreground">Required · Read and write access</span>
                        </div>
                        <Badge variant="outline">Active</Badge>
                      </div>
                      <Button className="outline" onClick={selectLocalFolder} disabled={localFolderBusy}>Change local folder</Button>
                    </Card>
                    <Card className="settings-card users-settings-card">
                      <h3>Users</h3>
                      <p>
                        Add the people who own and manage deals in this
                        workspace.
                      </p>
                      {(db.users || []).length === 0 ? (
                        <div className="users-empty-note">
                          Create your profile first. This will be the primary
                          user (Self).
                        </div>
                      ) : null}
                      {(db.users || []).map((user, index) => (
                        <details
                          className="workspace-user-record"
                          key={user.id}
                          open={index === 0}
                        >
                          <summary className="workspace-user-heading">
                            <div>
                              <b>
                                {index === 0
                                  ? "Your profile"
                                  : user.fullName || "New user"}
                              </b>
                              <small>
                                {index === 0
                                  ? "Primary user · Self"
                                  : user.designation || "Additional user"}
                              </small>
                            </div>
                            {index === 0 ? (
                              <span className="self-user-tag">SELF</span>
                            ) : (
                              <span className="external-user-tag">
                                USER {index + 1}
                              </span>
                            )}
                          </summary>
                          <div className="workspace-user-fields">
                            <Label>
                              Full name
                              <Input
                                value={user.fullName}
                                placeholder="Full name"
                                onChange={(e) =>
                                  setDb((d) => ({
                                    ...d,
                                    users: d.users.map((item) =>
                                      item.id === user.id
                                        ? { ...item, fullName: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </Label>
                            <Label>
                              Designation
                              <Input
                                value={user.designation}
                                placeholder="Designation"
                                onChange={(e) =>
                                  setDb((d) => ({
                                    ...d,
                                    users: d.users.map((item) =>
                                      item.id === user.id
                                        ? {
                                            ...item,
                                            designation: e.target.value,
                                          }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </Label>
                            <Label>
                              Company
                              <Input
                                value={user.company}
                                placeholder="Company"
                                onChange={(e) =>
                                  setDb((d) => ({
                                    ...d,
                                    users: d.users.map((item) =>
                                      item.id === user.id
                                        ? { ...item, company: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </Label>
                            <Label>
                              Phone number
                              <Input
                                value={user.phone}
                                placeholder="Phone number"
                                onChange={(e) =>
                                  setDb((d) => ({
                                    ...d,
                                    users: d.users.map((item) =>
                                      item.id === user.id
                                        ? { ...item, phone: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </Label>
                            <Label className="workspace-user-email">
                              Email ID
                              <Input
                                type="email"
                                value={user.email}
                                placeholder="Email address"
                                onChange={(e) =>
                                  setDb((d) => ({
                                    ...d,
                                    users: d.users.map((item) =>
                                      item.id === user.id
                                        ? { ...item, email: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </Label>
                          </div>
                        </details>
                      ))}
                      <Button
                        className="outline users-add-button"
                        onClick={() =>
                          setDb((d) => ({
                            ...d,
                            users: [
                              ...(d.users || []),
                              {
                                id: uid(),
                                fullName: "",
                                designation: "",
                                company: "",
                                phone: "",
                                email: "",
                              },
                            ],
                          }))
                        }
                      >
                        ＋ Add user
                      </Button>
                    </Card>
                    <Card className="settings-card workspace-identity-card">
                      <h3>Workspace identity</h3>
                      <p>Set the name shown across your CRM.</p>
                      <Label>
                        Brand name
                        <Input
                          value={brandNameDraft}
                          onFocus={() => {
                            brandNameFocusedRef.current = true;
                          }}
                          onChange={(e) => setBrandNameDraft(e.target.value)}
                          onBlur={() => {
                            brandNameFocusedRef.current = false;
                            if (brandNameDraft !== db.brand) {
                              brandNameSavePendingRef.current = true;
                              setDb((d) => ({ ...d, brand: brandNameDraft }));
                            }
                          }}
                        />
                      </Label>
                      <Label className="favicon-upload-field">
                        Favicon
                        <div className="favicon-upload-row">
                          <Input ref={faviconInputRef} type="file" accept=".png,.ico,.svg,image/png,image/x-icon,image/vnd.microsoft.icon,image/svg+xml" disabled={faviconUploading} onChange={(e) => uploadFavicon(e.target.files?.[0] || null)} />
                          {faviconExists && <img className="favicon-preview" src={"/api/favicon?v=" + faviconVersion} alt="Current favicon" onError={() => setFaviconExists(false)} />}
                        </div>
                        <span className="favicon-upload-hint">PNG, ICO or SVG · Maximum 256 KB</span>
                        {faviconUploading && <span className="favicon-upload-hint">Uploading favicon…</span>}
                      </Label>
                      <div className="accent-picker">
                        <Label>Accent colour</Label>
                        <p className="accent-picker-hint">
                          Choose a standard colour for buttons, navigation and
                          highlights.
                        </p>
                        <div
                          className="accent-swatches"
                          role="group"
                          aria-label="Accent colour"
                        >
                          {[
                            { name: "Red", value: "#ef4444" },
                            { name: "Orange", value: "#f97316" },
                            { name: "Amber", value: "#d97706" },
                            { name: "Yellow", value: "#eab308" },
                            { name: "Lime", value: "#84cc16" },
                            { name: "Green", value: "#22c55e" },
                            { name: "Emerald", value: "#10b981" },
                            { name: "Teal", value: "#14b8a6" },
                            { name: "Cyan", value: "#06b6d4" },
                            { name: "Blue", value: "#3b82f6" },
                            { name: "Violet", value: "#8b5cf6" },
                            { name: "Rose", value: "#f43f5e" },
                          ].map((color) => (
                            <button
                              type="button"
                              key={color.value}
                              className={`accent-swatch ${db.accent.toLowerCase() === color.value ? "selected" : ""}`}
                              onClick={() => {
                                document.cookie = `crm-x-accent=${encodeURIComponent(color.value)}; path=/; max-age=31536000; SameSite=Lax`;
                                document.documentElement.style.setProperty("--crm-accent", color.value);
                                setDb((d) => ({ ...d, accent: color.value }));
                              }}
                              aria-label={color.name}
                              aria-pressed={
                                db.accent.toLowerCase() === color.value
                              }
                              title={color.name}
                            >
                              <span
                                className="accent-swatch-dot"
                                style={{ backgroundColor: color.value }}
                              />
                              {db.accent.toLowerCase() === color.value && (
                                <span className="accent-swatch-check">✓</span>
                              )}
                              <small>{color.name}</small>
                            </button>
                          ))}
                        </div>
                      </div>
                      <Label>
                        Favicon URL
                        <Input
                          placeholder="https://example.com/favicon.png"
                          onChange={(e) => {}}
                        />
                        <small>
                          Favicon upload and browser metadata can be connected
                          in the deployment stage.
                        </small>
                      </Label>
                    </Card>
                    <Card className="settings-card">
                      <h3>Appearance</h3>
                      <p>Choose how CRM-X looks on this device.</p>
                      <div className="theme-options">
                        <Button
                          className={db.theme === "light" ? "chosen" : ""}
                          onClick={() =>
                            setDb((d) => ({ ...d, theme: "light" }))
                          }
                        >
                          ☀ <b>Light</b>
                          <small>Bright and clear</small>
                        </Button>
                        <Button
                          className={db.theme === "dark" ? "chosen" : ""}
                          onClick={() =>
                            setDb((d) => ({ ...d, theme: "dark" }))
                          }
                        >
                          ◐ <b>Dark</b>
                          <small>Easy on the eyes</small>
                        </Button>
                      </div>
                    </Card>
                    <Card className="settings-card">
                      <h3>Data & backup</h3>
                      <p>
                        Your CRM-X workspace is saved in your connected GitHub
                        repository.
                      </p>
                      <div className="backup-groups">
                        <section className="backup-group">
                          <div className="backup-group-head">
                            <h4>Reports</h4>
                            <p>
                              Download reports of your sales activity and
                              workspace performance. Choose a time period to
                              create a report.
                            </p>
                          </div>
                          <div className="backup-group-actions">
                            <Button
                              className="primary"
                              onClick={() => {
                                setReportPipelines(
                                  db.pipelines.map((p) => p.id),
                                );
                                setReportMode("full");
                              }}
                            >
                              Export full report ↓
                            </Button>
                            <Button
                              className="outline"
                              onClick={() => {
                                setReportPipelines(
                                  db.pipelines.map((p) => p.id),
                                );
                                setReportMode("weekly");
                              }}
                            >
                              Last 7 days report ↓
                            </Button>
                            <Button
                              className="outline"
                              onClick={() => {
                                setReportPipelines(
                                  db.pipelines.map((p) => p.id),
                                );
                                setReportMode("today");
                              }}
                            >
                              Today's Report ↓
                            </Button>
                          </div>
                          <small>
                            Reports download as Word-compatible .doc files. Open
                            them in Microsoft Word or Google Docs.
                          </small>
                        </section>
                        <section className="backup-group">
                          <div className="backup-group-head">
                            <h4>Sales Control Chart</h4>
                            <p>
                              Generate a sales control chart from selected pipelines, with deal values, linked products, discussion remarks and live INR conversion formulas.
                            </p>
                          </div>
                          <div className="backup-group-actions">
                            <Button
                              className="primary"
                              onClick={() => {
                                setReportPipelines(db.pipelines.map((p) => p.id));
                                setReportMode("sales-control");
                              }}
                            >
                              Download Sales Control Chart ↓
                            </Button>
                          </div>
                          <small>
                            Download as an Excel workbook. Open in Google Sheets to calculate the live GOOGLEFINANCE exchange-rate formulas.
                          </small>
                        </section>
                        <section className="backup-group">
                          <div className="backup-group-head">
                            <h4>Backup &amp; restore</h4>
                            <p>
                              Save a complete copy of your CRM-X workspace or
                              restore one from a backup file. Backups include
                              records, settings, activity history and
                              attachments.
                            </p>
                          </div>
                          <div className="backup-group-actions">
                            <Button
                              className="outline"
                              disabled={backupBusy}
                              onClick={exportFullBackup}
                            >
                              {backupBusy
                                ? "Preparing backup…"
                                : "Export full backup ↓"}
                            </Button>
                            <Button
                              className="outline"
                              disabled={backupBusy}
                              onClick={() => importInputRef.current?.click()}
                            >
                              Import full backup ↑
                            </Button>
                            <input
                              ref={importInputRef}
                              type="file"
                              accept=".json,application/json"
                              hidden
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                void chooseBackupFile(file);
                              }}
                            />
                          </div>
                          <small>
                            Importing a backup replaces the current workspace
                            data. Export a backup first if you may need to
                            restore your current data later.
                          </small>
                        </section>
                        <section className="backup-group backup-group-danger">
                          <div className="backup-group-head">
                            <h4>Clear all data</h4>
                            <p>
                              Permanently remove workspace records, including
                              pipelines, deals, companies, contacts, products,
                              activities, attachments and All Logs. Your
                              workspace name and appearance settings will be
                              kept.
                            </p>
                          </div>
                          <div className="backup-group-actions">
                            <Button
                              className="outline danger-text"
                              onClick={() => {
                                setClearDataText("");
                                setClearDataOpen(true);
                              }}
                            >
                              Clear all data
                            </Button>
                          </div>
                          <small>
                            This cannot be undone. You will need to enter the
                            exact confirmation phrase before anything is
                            deleted.
                          </small>
                        </section>
                      </div>
                    </Card>
                  </div>
                </>
              )}
            </>
          )}
          <footer className="workspace-footer">
            © {new Date().getFullYear()} {db.brand?.trim() || "CRM-X"}
          </footer>
        </main>
      </div>
      {pipelineAction && pipelineActionOpen && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !pipelineDeleteOpen) {
              setPipelineActionOpen(false);
              setPipelineAction(null);
            }
          }}
        >
          <DialogContent className="crm-dialog-content modal pipeline-action-modal">
            <div className="modal-head">
              <div>
                <h2>Pipeline settings</h2>
                <p className="muted">{pipelineAction.name}</p>
              </div>
              <Button
                onClick={() => {
                  setPipelineActionOpen(false);
                  setPipelineAction(null);
                }}
              >
                ×
              </Button>
            </div>
            <Label>
              Pipeline name
              <Input
                value={pipelineEditName}
                onChange={(e) => setPipelineEditName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") renamePipeline();
                }}
              />
            </Label>
            <div className="drawer-footer">
              <Button
                className="danger-text"
                disabled={db.pipelines.length <= 1}
                onClick={requestPipelineDelete}
              >
                Delete pipeline
              </Button>
              <div className="push" />
              <Button
                className="outline"
                onClick={() => {
                  setPipelineActionOpen(false);
                  setPipelineAction(null);
                }}
              >
                Cancel
              </Button>
              <Button className="primary" onClick={renamePipeline}>
                Save name
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {pipelineDeleteOpen && pipelineAction && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setPipelineDeleteOpen(false);
              setPipelineAction(null);
            }
          }}
        >
          <DialogContent className="crm-dialog-content modal pipeline-delete-modal">
            <div className="modal-head">
              <div>
                <h2>Delete pipeline</h2>
                <p className="muted">
                  This will permanently delete the pipeline and all deals and
                  activity logs associated with it. This cannot be undone.
                </p>
              </div>
              <Button
                onClick={() => {
                  setPipelineDeleteOpen(false);
                  setPipelineAction(null);
                }}
              >
                ×
              </Button>
            </div>
            <Label>
              To confirm, type exactly:{" "}
              <b>I want to delete {pipelineAction.name}</b>
              <Input
                autoFocus
                value={pipelineDeleteText}
                onChange={(e) => setPipelineDeleteText(e.target.value)}
                placeholder={"I want to delete " + pipelineAction.name}
              />
            </Label>
            <div className="drawer-footer">
              <div className="push" />
              <Button
                className="outline"
                onClick={() => {
                  setPipelineDeleteOpen(false);
                  setPipelineAction(null);
                }}
              >
                Cancel
              </Button>
              <Button
                className="danger"
                disabled={
                  pipelineDeleteText !==
                    "I want to delete " + pipelineAction.name ||
                  db.pipelines.length <= 1
                }
                onClick={deletePipeline}
              >
                Delete permanently
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {reportMode && (
        <Dialog open onOpenChange={(open) => !open && setReportMode(null)}>
          <DialogContent className="crm-dialog-content modal report-pipeline-modal">
            <div className="modal-head">
              <div>
                <h2>{reportMode === "sales-control" ? "Select pipelines for Sales Control Chart" : "Select pipelines"}</h2>
                <p className="muted">
                  {reportMode === "sales-control"
                    ? "Choose the pipelines whose deals should appear in the Sales Control Chart."
                    : "Choose which pipelines to include. Other workspace activities will remain in the report."}
                </p>
              </div>
              <Button onClick={() => setReportMode(null)}>×</Button>
            </div>
            <div className="report-pipeline-options">
              <div className="report-pipeline-actions">
                <Button
                  className="outline"
                  onClick={() =>
                    setReportPipelines(db.pipelines.map((p) => p.id))
                  }
                >
                  Select all
                </Button>
                <Button
                  className="outline"
                  onClick={() => setReportPipelines([])}
                >
                  Clear all
                </Button>
              </div>
              {db.pipelines.map((p) => (
                <label className="report-pipeline-option" key={p.id}>
                  <input
                    type="checkbox"
                    checked={reportPipelines.includes(p.id)}
                    onChange={(e) =>
                      setReportPipelines((current) =>
                        e.target.checked
                          ? [...current, p.id]
                          : current.filter((id) => id !== p.id),
                      )
                    }
                  />
                  <span>{p.name}</span>
                </label>
              ))}
            </div>
            <div className="drawer-footer">
              <div className="push" />
              <Button className="outline" onClick={() => setReportMode(null)}>
                Cancel
              </Button>
              <Button
                className="primary"
                disabled={reportMode === "sales-control" && backupBusy}
                onClick={async () => {
                  if (reportMode === "sales-control") {
                    setBackupBusy(true);
                    try {
                      await workspaceSaveQueue;
                      const response = await localCrmDataRequest("/api/crm-data", { cache: "no-store" });
                      const result = await response.json();
                      if (!response.ok) {
                        throw new Error(result.error || "Could not read the latest CRM data.");
                      }
                      const latestDB = result.db as DB | undefined;
                      if (!latestDB || !Array.isArray(latestDB.deals)) {
                        throw new Error("The latest CRM data could not be loaded.");
                      }
                      await exportSalesControlChart(latestDB, reportPipelines);
                      sonnerToast.success("Sales Control Chart downloaded.");
                    } catch (error: any) {
                      sonnerToast.error("Could not generate Sales Control Chart: " + (error?.message || "Unknown error"));
                    } finally {
                      setBackupBusy(false);
                      setReportMode(null);
                    }
                    return;
                  }
                  exportManagementReport(db, reportMode, reportPipelines);
                  setReportMode(null);
                }}
              >
                {backupBusy && reportMode === "sales-control" ? "Preparing…" : reportMode === "sales-control" ? "Download Sales Control Chart" : "Download report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <AlertDialog
        open={clearDataOpen}
        onOpenChange={(open) => {
          if (!backupBusy) {
            setClearDataOpen(open);
            if (!open) setClearDataText("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all CRM-X data?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all pipelines and deals, companies,
              contacts, products, activities, company notes and attachments, All
              Logs, and any other workspace records. Your workspace name and
              appearance settings will be kept. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label>
              Type exactly: <b>Yes I want to delete all the data</b>
            </Label>
            <Input
              autoFocus
              value={clearDataText}
              onChange={(e) => setClearDataText(e.target.value)}
              placeholder="Yes I want to delete all the data"
              disabled={backupBusy}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={backupBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={
                backupBusy ||
                clearDataText !== "Yes I want to delete all the data"
              }
              onClick={(e) => {
                e.preventDefault();
                const cleared: DB = {
                  pipelines: [
                    { id: "pl-botx", name: "Bot X", stages: [...stages] },
                  ],
                  deals: [],
                  companies: [],
                  companyNotes: [],
                  contacts: [],
                  products: [],
                  tasks: [],
                  auditLog: [],
                  users: [],
                  brand: db.brand,
                  theme: db.theme,
                  accent: db.accent,
                };
                cachedWorkspace = cleared;
                setDb(cleared);
                setActivePipeline("Bot X");
                setSelectedCompany(null);
                setSelectedDeal(null);
                setLogsPage(1);
                setClearDataOpen(false);
                setClearDataText("");
                sonnerToast.success("All CRM-X data has been cleared.");
              }}
            >
              {backupBusy ? "Please wait…" : "Delete all data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={importDialogOpen}
        onOpenChange={(open) => {
          if (!backupBusy) {
            setImportDialogOpen(open);
            if (!open) {
              setImportCandidate(null);
              setImportFileName("");
              if (importInputRef.current) importInputRef.current.value = "";
            }
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace all CRM-X data?</AlertDialogTitle>
            <AlertDialogDescription>
              You are importing <b>{importFileName}</b>. Continuing will
              overwrite all current workspace data, including pipelines and
              deals, companies, contacts, products, activities, company notes
              and attachments, All Logs, and settings. This cannot be undone.
              Export your current data first if you may need it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={backupBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={backupBusy}
              onClick={(e) => {
                e.preventDefault();
                void restoreFullBackup();
              }}
            >
              {backupBusy ? "Restoring…" : "Continue and replace data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {modal && (
        <Modal
          type={modal.type}
          item={modal.item}
          db={db}
          onClose={() => setModal(null)}
          onSave={save}
          onDelete={remove}
          onCreate={openCreate}
        />
      )}
    </div>
  );
}
function AttachmentPreviewDialog({
  file,
  onClose,
}: {
  file: ActivityAttachment;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="crm-dialog-content modal attachment-preview-modal">
        <div className="modal-head">
          <div>
            <h2>{file.name}</h2>
            <p className="muted">
              {file.type === "application/pdf"
                ? "PDF document"
                : "Image attachment"}
            </p>
          </div>
          <Button
            className="outline"
            onClick={() => {
              const link = document.createElement("a");
              link.href = file.dataUrl;
              link.download = file.name;
              link.click();
            }}
          >
            <Download size={15} /> Download
          </Button>
          <Button onClick={onClose}>×</Button>
        </div>
        <div className="attachment-preview-content">
          {file.type === "application/pdf" ? (
            <iframe src={file.dataUrl} title={file.name} />
          ) : (
            <img src={file.dataUrl} alt={file.name} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CompanyDetail({
  id,
  db,
  onBack,
  onTask,
  onDeal,
  onUpdateCompany,
  onAddNote,
  onDeleteNote,
}: {
  id: string;
  db: DB;
  onBack: () => void;
  onTask: () => void;
  onDeal: (id: string) => void;
  onUpdateCompany: (c: Company) => void;
  onAddNote: (note: CompanyNote) => void;
  onDeleteNote: (id: string) => void;
}) {
  const c = db.companies.find((x) => x.id === id)!;
  const deals = db.deals.filter((d) => d.companyId === id);
  const contacts = db.contacts.filter((p) => p.companyId === id);
  const [tab, setTab] = useState("details");
  const [overviewEditing, setOverviewEditing] = useState(false);
  const [overviewContactSearch, setOverviewContactSearch] = useState("");
  const [overviewContactOpen, setOverviewContactOpen] = useState(false);
  const [overviewDraft, setOverviewDraft] = useState<any>({...c, tags: c.tags || [], contactIds: db.contacts.filter((p) => p.companyId === id).map((p) => p.id), production: c.production || [], machines: c.machines || []});
  const [noteText, setNoteText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ActivityAttachment | null>(null);
  const notes = (db.companyNotes || [])
    .filter((n) => n.companyId === id)
    .sort((a, b) => b.at.localeCompare(a.at));
  const addNote = async () => {
    if (!noteText.trim() && !files.length) return;
    setBusy(true);
    try {
      const attachments = await Promise.all(
        files.map(
          (file) =>
            new Promise<ActivityAttachment>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  name: file.name,
                  dataUrl: String(reader.result),
                  type: file.type || "application/octet-stream",
                });
              reader.onerror = () =>
                reject(new Error("Could not read " + file.name));
              reader.readAsDataURL(file);
            }),
        ),
      );
      onAddNote({
        id: uid(),
        companyId: id,
        text: noteText.trim(),
        at: new Date().toISOString(),
        attachments,
      });
      setNoteText("");
      setFiles([]);
    } catch (e: any) {
      sonnerToast.error(e.message || "Could not attach images.");
    } finally {
      setBusy(false);
    }
  };
  const handleFiles = (list: FileList | null) => {
    if (!list) return;
    const selected = Array.from(list).filter(
      (file) =>
        file.type.startsWith("image/") || file.type === "application/pdf",
    );
    if (selected.length !== list.length)
      sonnerToast.error("Only image and PDF files can be attached.");
    setFiles((current) => [...current, ...selected].slice(0, 6));
  };
  const dateLabel = (value: string) =>
    new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <>
      <Button className="back-link" onClick={onBack}>
        ← Companies
      </Button>
      <div className="company-profile-head">
        <div className="company-avatar large">{initials(c.name)}</div>
        <div>
          <h1>{c.name}</h1>
          <p>
            {c.industry} · {c.city}
          </p>
        </div>
        <div className="push" />
        <Button className="primary" onClick={onTask}>
          ＋ Create task
        </Button>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="profile-tabs">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pipelines">
            Pipelines ({deals.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "details" && (
        <div className="company-notes">
          <section className="settings-card company-note-composer">
            <h3>Company activity</h3>
            <p className="muted">
              Record calls, meetings, follow-ups and other updates for this
              company.
            </p>
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g. Called Mr. Hari for follow up on velcro machine."
              rows={4}
            />
            <div className="company-note-compose-footer">
              <label className="company-attach">
                <Paperclip size={16} />
                <span>Attach images / PDFs</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  hidden
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </label>
              <span className="muted">
                {files.length
                  ? files.length + " attachment(s) selected"
                  : "Images or PDFs · Up to 6 files"}
              </span>
              <div className="push" />
              <Button
                className="primary"
                disabled={busy || (!noteText.trim() && !files.length)}
                onClick={addNote}
              >
                {busy ? "Saving..." : "Save record"}
              </Button>
            </div>
            {files.length > 0 && (
              <div className="company-note-previews">
                {files.map((file, index) => (
                  <div key={file.name + index}>
                    <ImageIcon size={15} />
                    <span>{file.name}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setFiles((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <X size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="company-note-timeline">
            <div className="section-title">
              <h3>Activity timeline</h3>
              <span>{notes.length} records</span>
            </div>
            {notes.length ? (
              notes.map((note: CompanyNote) => (
                <article
                  className="company-note-entry"
                  key={note.id}
                  onDoubleClick={() => setDeleteId(note.id)}
                  title="Double-click to delete this record"
                >
                  <div className="company-note-marker" />
                  <div className="company-note-entry-head">
                    <b>{dateLabel(note.at)}</b>
                    <span>Double-click to delete</span>
                  </div>
                  {note.text && <p>{note.text}</p>}
                  {((note.attachments || []).length > 0 ||
                    (note.images || []).length > 0) && (
                    <div className="activity-attachments">
                      {(
                        note.attachments ||
                        (note.images || []).map(
                          (img: { name: string; dataUrl: string }) => ({
                            ...img,
                            type: "image/*",
                          }),
                        )
                      ).map((file: ActivityAttachment, i: number) => (
                        <button
                          type="button"
                          className="activity-attachment"
                          key={i}
                          onClick={() => setPreview(file)}
                        >
                          {file.type.startsWith("image") ? (
                            <img src={file.dataUrl} alt={file.name} />
                          ) : (
                            <span className="activity-pdf-icon">
                              <FileText size={22} />
                            </span>
                          )}
                          <small>{file.name}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))
            ) : (
              <div className="empty-logs">
                No company activity recorded yet.
              </div>
            )}
          </section>
        </div>
      )}
      {preview && (
        <AttachmentPreviewDialog
          file={preview}
          onClose={() => setPreview(null)}
        />
      )}
      {tab === "overview" && (
        <div className="company-overview-edit-wrap">
          <div className="section-title company-overview-actions">
            <h3>Company overview</h3>
            {!overviewEditing ? <Button className="outline" onClick={() => { setOverviewDraft({...c,tags:c.tags||[],contactIds:db.contacts.filter((p)=>p.companyId===id).map((p)=>p.id),production:c.production||[],machines:c.machines||[]}); setOverviewContactSearch(""); setOverviewContactOpen(false); setOverviewEditing(true); }}>Edit company</Button> : <div className="contact-page-actions"><Button className="outline" onClick={() => {setOverviewEditing(false);setOverviewContactSearch("");}}>Cancel</Button><Button className="primary" onClick={() => {
              if(!String(overviewDraft.name||"").trim()){sonnerToast.error("Please enter a company name.");return;}
              const invalidP=(overviewDraft.production||[]).some((x:any)=>!String(x.product||"").trim()||(String(x.quantity??"").trim()!==""&&(!Number.isFinite(Number(x.quantity))||Number(x.quantity)<=0)));
              const invalidM=(overviewDraft.machines||[]).some((x:any)=>!String(x.name||"").trim()||(String(x.quantity??"").trim()!==""&&(!Number.isFinite(Number(x.quantity))||Number(x.quantity)<=0)));
              if(invalidP||invalidM){sonnerToast.error("Enter a product or machine name. Quantity is optional, but must be greater than zero when entered.");return;}
              onUpdateCompany({...overviewDraft,name:String(overviewDraft.name||"").trim(),tags:overviewDraft.tags||[],contactIds:overviewDraft.contactIds||[],production:(overviewDraft.production||[]).map((x:any)=>({...x,product:String(x.product||"").trim(),quantity:String(x.quantity??"").trim()})),machines:(overviewDraft.machines||[]).map((x:any)=>({...x,name:String(x.name||"").trim(),quantity:String(x.quantity??"").trim()}))}); setOverviewEditing(false);setOverviewContactSearch("");
            }}>Save Changes</Button></div>}
          </div>
          <div className="company-overview-grid">
            <section className="settings-card company-record-overview">
              <h3>Company information</h3>
              <div className="company-overview-fields">
                {overviewEditing ? <>
                  <Label>Company name *<Input value={overviewDraft.name||""} onChange={e=>setOverviewDraft((v:any)=>({...v,name:e.target.value}))}/></Label>
                  <Label>Industry<Input value={overviewDraft.industry||""} onChange={e=>setOverviewDraft((v:any)=>({...v,industry:e.target.value}))}/></Label>
                  <Label>Email ID<Input type="email" value={overviewDraft.email||""} onChange={e=>setOverviewDraft((v:any)=>({...v,email:e.target.value}))}/></Label>
                  <Label>Phone<Input value={overviewDraft.phone||""} onChange={e=>setOverviewDraft((v:any)=>({...v,phone:e.target.value}))}/></Label>
                  <Label>Website<Input value={overviewDraft.website||""} onChange={e=>setOverviewDraft((v:any)=>({...v,website:e.target.value}))}/></Label>
                  <div className="company-overview-full"><Label>Tags</Label><div className="contact-tag-list">{(overviewDraft.tags||[]).map((tag:string)=><button type="button" className="contact-tag selected" key={tag} onClick={()=>setOverviewDraft((v:any)=>({...v,tags:v.tags.filter((x:string)=>x!==tag)}))}>{tag} ×</button>)}</div><Input placeholder="Type a tag and press Enter" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();const value=e.currentTarget.value.trim();if(value&&!((overviewDraft.tags||[]).some((x:string)=>x.toLowerCase()===value.toLowerCase())))setOverviewDraft((v:any)=>({...v,tags:[...(v.tags||[]),value]}));e.currentTarget.value="";}}}/><div className="contact-tag-list contact-tag-suggestions">{[...new Set([...(db.contactTags||[]),...(db.contacts||[]).flatMap((x:any)=>x.tags||[]),...(db.companies||[]).flatMap((x:any)=>x.tags||[])])].filter((tag:string)=>!(overviewDraft.tags||[]).includes(tag)).map((tag:string)=><button type="button" className="contact-tag" key={tag} onClick={()=>setOverviewDraft((v:any)=>({...v,tags:[...(v.tags||[]),tag]}))}>{tag}</button>)}</div></div>
                </> : <>
                  <Label>Company name<div className="company-readonly-field">{c.name||"—"}</div></Label>
                  <Label>Industry<div className="company-readonly-field">{c.industry||"—"}</div></Label>
                  <Label>Email ID<div className="company-readonly-field">{c.email||"—"}</div></Label>
                  <Label>Phone<div className="company-readonly-field">{c.phone||"—"}</div></Label>
                  <Label>Website<div className="company-readonly-field">{c.website||"—"}</div></Label>
                  <div className="company-overview-full"><Label>Tags</Label><div className="company-readonly-field company-readonly-tags">{(c.tags||[]).length?(c.tags||[]).join(", "):"—"}</div></div>
                </>}
              </div>
            </section>
            <section className="settings-card company-record-overview">
              <h3>Address & Location</h3>
              <div className="company-overview-fields">
                {overviewEditing ? <>
                  <Label>City<Input value={overviewDraft.city||""} onChange={e=>setOverviewDraft((v:any)=>({...v,city:e.target.value}))}/></Label>
                  <Label>State<Input list="crm-indian-states" value={overviewDraft.state||""} onChange={e=>setOverviewDraft((v:any)=>({...v,state:e.target.value}))}/><datalist id="crm-indian-states"><option value="Andhra Pradesh"/><option value="Haryana"/><option value="Karnataka"/><option value="Kerala"/><option value="Maharashtra"/><option value="Punjab"/><option value="Rajasthan"/><option value="Tamil Nadu"/><option value="Telangana"/><option value="Uttar Pradesh"/><option value="West Bengal"/></datalist></Label>
                  <div className="company-overview-full"><Label>Address<Textarea rows={2} value={overviewDraft.address||""} onChange={e=>setOverviewDraft((v:any)=>({...v,address:e.target.value}))}/></Label></div>
                  <div className="company-overview-full"><Label>Map location</Label><div className="contact-location-edit"><Input value={overviewDraft.locationLink||""} onChange={e=>setOverviewDraft((v:any)=>({...v,locationLink:e.target.value,locationSource:"manual"}))} placeholder="Paste Google Maps link"/><Button type="button" variant="outline" onClick={()=>{if(!navigator.geolocation){sonnerToast.error("Location is not available on this device.");return;}navigator.geolocation.getCurrentPosition(p=>setOverviewDraft((v:any)=>({...v,locationSource:"current",locationCoordinates:p.coords.latitude+","+p.coords.longitude,locationLink:""})),()=>sonnerToast.error("Could not get your location."),{enableHighAccuracy:true,timeout:12000});}}>Use current location</Button><span className="muted">{overviewDraft.locationCoordinates||""}</span></div></div>
                </> : <>
                  <Label>City<div className="company-readonly-field">{c.city||"—"}</div></Label>
                  <Label>State<div className="company-readonly-field">{c.state||"—"}</div></Label>
                  <div className="company-overview-full"><Label>Address</Label><div className="company-readonly-field company-readonly-multiline">{c.address||"—"}</div>{(c.locationLink||c.locationCoordinates)&&<a className="contact-data-link" href={c.locationSource==="current"&&c.locationCoordinates?"https://www.google.com/maps?q="+encodeURIComponent(c.locationCoordinates):c.locationLink} target="_blank" rel="noreferrer">Open map location</a>}</div>
                </>}
              </div>
            </section>
            <section className="settings-card company-record-overview">
              <div className="section-title"><h3>Associated Contacts</h3><span>{(overviewEditing?(overviewDraft.contactIds||[]):contacts.map((p)=>p.id)).length}</span></div>
              {overviewEditing ? <>
                <div className="contact-tag-list">{(overviewDraft.contactIds||[]).map((id:string)=>{const p=db.contacts.find((x)=>x.id===id);return p?<button type="button" className="contact-tag selected" key={id} onClick={()=>setOverviewDraft((v:any)=>({...v,contactIds:(v.contactIds||[]).filter((x:string)=>x!==id)}))}>{p.firstName} {p.lastName} ×</button>:null;})}</div>
                <div className="deal-search-choice"><Input value={overviewContactSearch} onFocus={()=>setOverviewContactOpen(true)} onChange={e=>{setOverviewContactSearch(e.target.value);setOverviewContactOpen(true);}} placeholder="Search contacts by name, email or phone…"/>{overviewContactOpen&&<div className="deal-search-choice-menu">{db.contacts.filter((p)=>!(overviewDraft.contactIds||[]).includes(p.id)&&[p.firstName,p.lastName,p.email,p.phone,p.designation,p.title].join(" ").toLowerCase().includes(overviewContactSearch.toLowerCase())).map((p) => <button type="button" key={p.id} onClick={()=>{setOverviewDraft((v:any)=>({...v,contactIds:[...(v.contactIds||[]),p.id]}));setOverviewContactSearch("");setOverviewContactOpen(false);}}><b>{p.firstName} {p.lastName}</b><small>{p.designation||p.title||"—"} · {p.email}</small></button>)}</div>}</div>
              </> : <>{contacts.map((p) => <a className="mini-record contact-related-link" key={p.id} href={contactPath(p, db)}><span className="person-avatar">{initials(p.firstName+" "+p.lastName)}</span><span><b>{p.firstName} {p.lastName}</b><small>{p.title} · {p.email}</small></span></a>)}{!contacts.length&&<p className="company-record-empty">No contacts linked to this company.</p>}</>}
            </section>
            <section className="settings-card company-record-overview">
              <div className="section-title"><h3>Product Mix</h3><span>{(overviewEditing?overviewDraft.production:c.production||[]).length} products</span>{overviewEditing&&<Button variant="outline" onClick={()=>setOverviewDraft((v:any)=>({...v,production:[...(v.production||[]),{id:uid(),product:"",quantity:"",period:"day"}]}))}>＋ Add product</Button>}</div>
              {overviewEditing ? (overviewDraft.production||[]).map((entry:any,index:number)=><div className="company-record-row" key={entry.id}><Label>Product name *<Input value={entry.product||""} onChange={e=>setOverviewDraft((v:any)=>({...v,production:v.production.map((x:any,i:number)=>i===index?{...x,product:e.target.value}:x)}))}/></Label><Label>Quantity (optional)<Input type="number" min="1" value={entry.quantity??""} onChange={e=>setOverviewDraft((v:any)=>({...v,production:v.production.map((x:any,i:number)=>i===index?{...x,quantity:e.target.value}:x)}))}/></Label><Label>Period<Select value={entry.period||"day"} onValueChange={v=>setOverviewDraft((x:any)=>({...x,production:x.production.map((r:any,i:number)=>i===index?{...r,period:v}:r)}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="day">Per day</SelectItem><SelectItem value="week">Per week</SelectItem><SelectItem value="month">Per month</SelectItem><SelectItem value="year">Per year</SelectItem></SelectContent></Select></Label><Button variant="outline" onClick={()=>setOverviewDraft((v:any)=>({...v,production:v.production.filter((_:any,i:number)=>i!==index)}))}>Remove</Button></div>) : (c.production||[]).map((entry:any,index:number)=><div className="company-record-row" key={entry.id||index}><Label>Product name *<div className="company-readonly-field">{entry.product||"—"}</div></Label><Label>Quantity (optional)<div className="company-readonly-field">{String(entry.quantity??"").trim()||"—"}</div></Label><Label>Period<div className="company-readonly-field">{({day:"Per day",week:"Per week",month:"Per month",year:"Per year"} as any)[entry.period||"day"]}</div></Label></div>)}
            </section>
            <section className="settings-card company-record-overview">
              <div className="section-title"><h3>Present Machines</h3><span>{(overviewEditing?overviewDraft.machines:c.machines||[]).length} types</span>{overviewEditing&&<Button variant="outline" onClick={()=>setOverviewDraft((v:any)=>({...v,machines:[...(v.machines||[]),{id:uid(),name:"",quantity:""}]}))}>＋ Add machine</Button>}</div>
              {overviewEditing ? (overviewDraft.machines||[]).map((entry:any,index:number)=><div className="company-record-row machine-row" key={entry.id}><Label>Machine name *<Input value={entry.name||""} onChange={e=>setOverviewDraft((v:any)=>({...v,machines:v.machines.map((x:any,i:number)=>i===index?{...x,name:e.target.value}:x)}))}/></Label><Label>Quantity (optional)<Input type="number" min="1" value={entry.quantity??""} onChange={e=>setOverviewDraft((v:any)=>({...v,machines:v.machines.map((x:any,i:number)=>i===index?{...x,quantity:e.target.value}:x)}))}/></Label><Button variant="outline" onClick={()=>setOverviewDraft((v:any)=>({...v,machines:v.machines.filter((_:any,i:number)=>i!==index)}))}>Remove</Button></div>) : (c.machines||[]).map((entry:any,index:number)=><div className="company-record-row machine-row" key={entry.id||index}><Label>Machine name *<div className="company-readonly-field">{entry.name||"—"}</div></Label><Label>Quantity (optional)<div className="company-readonly-field">{String(entry.quantity??"").trim()||"—"}</div></Label></div>)}
            </section>
            <section className="settings-card company-record-overview">
              <h3>Additional information</h3>
              {overviewEditing ? <Label>Description<Textarea rows={3} value={overviewDraft.description||""} onChange={e=>setOverviewDraft((v:any)=>({...v,description:e.target.value}))}/></Label> : <><Label>Description</Label><div className="company-readonly-field company-readonly-multiline">{c.description||"—"}</div></>}
            </section>
          </div>
        </div>
      )}
      {tab === "pipelines" && (
        <div className="profile-columns">
          <section className="settings-card wide">
            <div className="section-title">
              <h3>Pipeline deals</h3>
              <span>{deals.length}</span>
            </div>
            {deals.map((d) => (
              <Button
                className="deal-row"
                key={d.id}
                onClick={() => onDeal(d.id)}
              >
                <span>
                  <b>{d.name}</b>
                  <small>
                    {d.stage} · Closes {d.closingDate}
                  </small>
                </span>
                <b>{money(d.value)}</b>
              </Button>
            ))}
            {!deals.length && (
              <div className="empty-logs">No deals linked to this company.</div>
            )}
          </section>
        </div>
      )}
      <AlertDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this record?</AlertDialogTitle>
            <AlertDialogDescription>
              This activity and its attached images will be permanently deleted
              from this company timeline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteId(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteId) onDeleteNote(deleteId);
                setDeleteId(null);
              }}
            >
              Okay
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <small>{label}</small>
      <span>{value || "—"}</span>
    </div>
  );
}
function DealDrawer({
  deal,
  db,
  onClose,
  onEdit,
  onDelete,
  onMove,
}: {
  deal: Deal;
  db: DB;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (n: number) => void;
}) {
  const c = db.companies.find((x) => x.id === deal.companyId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="crm-sheet">
        <aside className="drawer deal-drawer">
          <div className="drawer-top">
            <span>DEAL DETAILS</span>
            <div>
              <Button onClick={() => onMove(-1)}>←</Button>
              <Button onClick={() => onMove(1)}>→</Button>
              <Button onClick={onClose}>×</Button>
            </div>
          </div>
          <div className="drawer-content">
            <div className="eyebrow">
              #{deal.id.toUpperCase()} · {deal.stage}
            </div>
            <h2>{deal.name}</h2>
            <p className="muted">{c?.name}</p>
            <div className="deal-amount">{money(deal.value)}</div>
            <div className="detail-grid">
              <Info label="Stage" value={deal.stage} />
              <Info label="Closing date" value={deal.closingDate} />
              <Info label="Owner" value={deal.owner} />
              <Info label="Source" value={deal.source} />
            </div>
            <h3>Contacts</h3>
            {deal.contactIds
              .map((id) => db.contacts.find((x) => x.id === id))
              .filter(Boolean)
              .map((p) => (
                <a className="mini-record contact-related-link" key={p!.id} href={contactPath(p!, db)}>
                  <span className="person-avatar">
                    {initials(p!.firstName + " " + p!.lastName)}
                  </span>
                  <span>
                    <b>
                      {p!.firstName} {p!.lastName}
                    </b>
                    <small>{p!.email}</small>
                  </span>
                </a>
              ))}
            <h3>Products</h3>
            {deal.productIds
              .map((id) => db.products.find((x) => x.id === id))
              .filter(Boolean)
              .map((p) => (
                <div className="product-line" key={p!.id}>
                  <span>{p!.name}</span>
                  <b>{money(p!.price)}</b>
                </div>
              ))}
            <h3>Notes</h3>
            <p>{deal.notes || "No notes added."}</p>
          </div>
          <div className="drawer-footer">
            <ConfirmAction
              trigger={<Button className="danger-text">Delete</Button>}
              title="Delete deal?"
              description="This deal will be permanently removed from CRM-X."
              confirmLabel="Delete deal"
              onConfirm={onDelete}
            />
            <Button className="primary" onClick={onEdit}>
              Edit deal
            </Button>
          </div>
        </aside>
      </DialogContent>
    </Dialog>
  );
}
function Modal({
  type,
  item,
  db,
  onClose,
  onSave,
  onDelete,
  onCreate,
}: {
  type: string;
  item?: any;
  db: DB;
  onClose: () => void;
  onSave: (t: string, x: any) => void;
  onDelete: (t: string, id: string) => void;
  onCreate: (t: string) => void;
}) {
  const [form, setForm] = useState<any>({});
  const [pipelineName, setPipelineName] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [companyOpen, setCompanyOpen] = useState(false);
  const [newContactTag, setNewContactTag] = useState("");
  useEffect(() => {
    setForm(
      item
        ? {
            ...item,
            ...(type === "Company"
              ? {
                  production: Array.isArray(item.production)
                    ? item.production
                    : [],
                  machines: Array.isArray(item.machines) ? item.machines : [],
                }
              : {}),
          }
        : {
            ...(type === "Company" ? { production: [], machines: [] } : {}),
            ...(type === "Contact" ? { tags: [], locationSource: "manual", locationLink: "", locationCoordinates: "" } : {}),
            ...(type === "Deal"
              ? {
                  stage: "New",
                  value: 0,
                  contactIds: [],
                  productIds: [],
                  closingDate: "",
                }
              : type === "Task"
                ? {
                    status: "Not started",
                    priority: "Normal",
                    contactIds: [],
                    productIds: [],
                    dueDate: today,
                  }
                : {}),
          },
    );
    setPipelineName(item?.name || "");
    setNewContactTag("");
  }, [item, type]);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const field = (
    label: string,
    key: string,
    placeholder = "",
    kind = "text",
  ) => (
    <Label>
      {label}
      <Input
        type={kind}
        placeholder={placeholder}
        value={form[key] ?? ""}
        onChange={(e) =>
          set(key, kind === "number" ? Number(e.target.value) : e.target.value)
        }
      />
    </Label>
  );
  const select = (
    label: string,
    key: string,
    options: { value: string; label: string }[],
  ) => (
    <Label>
      {label}
      <Select
        value={form[key] || "__none__"}
        onValueChange={(v) => set(key, v === "__none__" ? "" : v)}
      >
        <SelectTrigger>
          <SelectValue placeholder={"Select " + label.toLowerCase()} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Select {label.toLowerCase()}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Label>
  );
  const searchableCompany = () => {
    const selected = db.companies.find(
      (company) => company.id === form.companyId,
    );
    const q = companySearch.trim().toLowerCase();
    const matches = db.companies.filter((company) =>
      company.name.toLowerCase().includes(q),
    );
    return (
      <Label>
        Company
        <div className="company-combobox">
          <button
            type="button"
            className="company-combobox-trigger"
            aria-expanded={companyOpen}
            onClick={() => {
              setCompanyOpen((open) => !open);
              setCompanySearch("");
            }}
          >
            <span className={selected ? "" : "company-combobox-placeholder"}>
              {selected?.name || "Select company"}
            </span>
            <span aria-hidden="true">⌄</span>
          </button>
          {companyOpen && (
            <div className="company-combobox-menu">
              <div className="company-combobox-search">
                <span aria-hidden="true">⌕</span>
                <input
                  autoFocus
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                  placeholder="Search companies..."
                  aria-label="Search companies"
                />
              </div>
              <div className="company-combobox-options">
                {matches.length ? (
                  matches.map((company) => (
                    <button
                      type="button"
                      key={company.id}
                      className={
                        "company-combobox-option" +
                        (form.companyId === company.id ? " selected" : "")
                      }
                      onClick={() => {
                        set("companyId", company.id);
                        setCompanyOpen(false);
                        setCompanySearch("");
                      }}
                    >
                      <span>{company.name}</span>
                      {form.companyId === company.id && (
                        <span aria-hidden="true">✓</span>
                      )}
                    </button>
                  ))
                ) : (
                  <p className="company-combobox-empty">No companies found</p>
                )}
              </div>
            </div>
          )}
        </div>
      </Label>
    );
  };
  const multi = (
    label: string,
    key: string,
    options: { id: string; label: string }[],
  ) => (
    <Label>
      {label}
      <MultiSelect
        value={form[key] || []}
        onChange={(v) => set(key, v)}
        options={options}
        placeholder={"Select " + label.toLowerCase()}
      />
    </Label>
  );
  const save = () => {
    const required =
      type === "Pipeline"
        ? form.name
        : type === "Company"
          ? form.name
          : type === "Contact"
            ? form.firstName
            : type === "Product"
              ? form.name
              : type === "Deal"
                ? form.name
                : form.title;
    if (!required) {
      sonnerToast.error("Please complete the required name field.");
      return;
    }
    onSave(type, form);
  };
  if (type === "Pipeline")
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="crm-sheet">
          <aside className="drawer form-drawer">
            <div className="drawer-top">
              <span>NEW PIPELINE</span>
              <Button onClick={onClose}>×</Button>
            </div>
            <div className="drawer-content">
              <h2>Create pipeline</h2>
              <p className="muted">
                Create a separate workspace for another project category. Deals
                added here will stay separate from your other pipelines.
              </p>
              <Label>
                Pipeline name
                <Input
                  type="text"
                  placeholder="e.g. Industrial Automation"
                  value={pipelineName}
                  onChange={(e) => setPipelineName(e.target.value)}
                />
              </Label>
            </div>
            <div className="drawer-footer">
              <div className="push" />
              <Button className="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                className="primary"
                onClick={() => {
                  if (!pipelineName.trim()) {
                    sonnerToast.error("Please enter a pipeline name.");
                    return;
                  }
                  onSave("Pipeline", { name: pipelineName.trim() });
                }}
              >
                Create pipeline
              </Button>
            </div>
          </aside>
        </DialogContent>
      </Dialog>
    );
  if (type === "Quick create") {
    const createOptions = [
      { name: "Deal", description: "Track a sales opportunity", Icon: BriefcaseBusiness },
      { name: "Contact", description: "Add a person to your network", Icon: ContactRound },
      { name: "Company", description: "Add a customer or business", Icon: Building2 },
      { name: "Product", description: "Add a product or service", Icon: Package },
      { name: "Task", description: "Create a task to follow up", Icon: ListTodo },
    ];
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="crm-dialog-content modal quick-modal">
          <div className="quick-modal-heading">
            <div>
              <h2>Create new</h2>
              <p>Choose what you would like to add.</p>
            </div>
            <Button className="quick-modal-close" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <X size={18} />
            </Button>
          </div>
          <div className="quick-create-options">
            {createOptions.map(({ name, description, Icon }) => (
              <Button className="quick-item" key={name} onClick={() => onCreate(name)}>
                <span className="quick-item-icon"><Icon size={18} strokeWidth={1.8} /></span>
                <span className="quick-item-copy">
                  <b>{name}</b>
                  <small>{description}</small>
                </span>
                <ArrowRight className="quick-item-arrow" size={16} />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    );
  }
  if (type === "Log details" && item) {
    const label = (key: string) =>
      (
        ({
          companyId: "Company",
          pipelineId: "Pipeline",
          contactIds: "Contacts",
          productIds: "Products",
          recordId: "Record",
        }) as Record<string, string>
      )[key] ||
      key.replace(/([A-Z])/g, " $1").replace(/^./, (x) => x.toUpperCase());
    const resolveId = (id: string, kind: string) =>
      kind === "companyId"
        ? db.companies.find((x) => x.id === id)?.name || "—"
        : kind === "pipelineId"
          ? db.pipelines.find((x) => x.id === id)?.name || "—"
          : kind === "contactIds"
            ? db.contacts
                .map((x) => ({
                  id: x.id,
                  name: [x.firstName, x.lastName].filter(Boolean).join(" "),
                }))
                .find((x) => x.id === id)?.name || "—"
            : kind === "productIds"
              ? db.products.find((x) => x.id === id)?.name || "—"
              : id;
    const value = (v: any, key = "") =>
      v === null || v === undefined || v === ""
        ? "—"
        : Array.isArray(v)
          ? v.length
            ? v
                .map((x) =>
                  typeof x === "string"
                    ? resolveId(x, key)
                    : typeof x === "object"
                      ? x.name || x.product || x.title || JSON.stringify(x)
                      : String(x),
                )
                .join(", ")
            : "—"
          : typeof v === "object"
            ? JSON.stringify(v)
            : ["companyId", "pipelineId", "contactIds", "productIds"].includes(
                  key,
                )
              ? resolveId(String(v), key)
              : String(v);
    const before = item.before || {};
    const after = item.after || {};
    const keys = Array.from(
      new Set([...Object.keys(before), ...Object.keys(after)]),
    ).filter(
      (k) =>
        !["id", "production", "machines"].includes(k) &&
        JSON.stringify(before[k]) !== JSON.stringify(after[k]),
    );
    const productionBefore = Array.isArray(before.production)
      ? before.production
      : [];
    const productionAfter = Array.isArray(after.production)
      ? after.production
      : [];
    const productionChanges = productionAfter
      .filter(
        (row: any) =>
          !productionBefore.some((oldRow: any) => oldRow.id === row.id),
      )
      .map(
        (row: any) =>
          "Production added: " +
          (row.product || "Unnamed product") +
          " — " +
          (row.quantity ?? "—") +
          " per " +
          (row.period || "day"),
      )
      .concat(
        productionBefore
          .filter(
            (row: any) =>
              !productionAfter.some((newRow: any) => newRow.id === row.id),
          )
          .map(
            (row: any) =>
              "Production removed: " +
              (row.product || "Unnamed product") +
              " — " +
              (row.quantity ?? "—") +
              " per " +
              (row.period || "day"),
          ),
      );
    const companyNote = item.noteId
      ? (db.companyNotes || []).find(
          (note: CompanyNote) => note.id === item.noteId,
        )
      : null;
    const dealNote = item.noteId
      ? (db.dealNotes || []).find((note: any) => note.id === item.noteId)
      : null;
    const activityNote = companyNote || dealNote;
    const noteAttachments: ActivityAttachment[] =
      activityNote && Array.isArray(activityNote.attachments)
        ? activityNote.attachments
        : companyNote && Array.isArray(companyNote.images)
          ? companyNote.images.map((file: any) => ({
              ...file,
              type: "image/legacy",
            }))
          : [];
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="crm-dialog-content modal log-detail-modal">
          <div className="modal-head">
            <div>
              <h2>Activity details</h2>
              <small className="muted">
                {new Date(item.at).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </small>
            </div>
            <Button
              className="log-modal-close focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
              onClick={onClose}
            >
              ×
            </Button>
          </div>
          <div className="log-detail-body">
            <div className="log-detail-summary">
              <span className="log-type">{item.entity}</span>
              <h3>{item.title}</h3>
              <b>
                {item.action === "stage_changed"
                  ? "Stage changed"
                  : item.action === "status_changed"
                    ? "Status changed"
                    : item.action === "activity_added"
                      ? item.entity === "Deal"
                        ? "Deal activity added"
                        : "Comment added"
                      : item.action === "activity_deleted"
                        ? item.entity === "Deal"
                          ? "Deal activity deleted"
                          : "Company activity deleted"
                        : item.action.charAt(0).toUpperCase() +
                          item.action.slice(1)}
              </b>
              <p>
                {activityNote?.text ||
                  (productionChanges.length
                    ? productionChanges.join("; ")
                    : item.details) ||
                  "No additional description was saved for this activity."}
              </p>
            </div>
            {noteAttachments.length > 0 && (
              <>
                <h3 className="log-section-title">
                  Attachments ({noteAttachments.length})
                </h3>
                <div className="company-note-images log-note-images">
                  {noteAttachments.map(
                    (file: ActivityAttachment, i: number) => (
                      <a
                        key={i}
                        href={file.dataUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={file.name}
                        className="log-attachment-link"
                      >
                        {file.type?.startsWith("image") ? (
                          <img src={file.dataUrl} alt={file.name} />
                        ) : (
                          <span className="log-pdf-attachment">
                            <FileText size={28} />
                            <small>PDF</small>
                          </span>
                        )}
                        <span>{file.name}</span>
                      </a>
                    ),
                  )}
                </div>
              </>
            )}
            {keys.length > 0 && (
              <>
                <h3 className="log-section-title">Record details</h3>
                <div className="log-change-list">
                  {keys.map((k) => (
                    <div className="log-change-row" key={k}>
                      <b>{label(k)}</b>
                      <div>
                        {before[k] !== undefined && (
                          <span>
                            <small>Before</small>
                            {value(before[k], k)}
                          </span>
                        )}
                        {after[k] !== undefined && (
                          <span>
                            <small>
                              {before[k] !== undefined ? "After" : "Value"}
                            </small>
                            {value(after[k], k)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            {!keys.length && !activityNote && (
              <p className="muted log-legacy-note">
                Detailed field snapshots are not available for this older log
                entry. The activity description above is the information
                recorded at the time.
              </p>
            )}
            {activityNote &&
              !activityNote.text &&
              noteAttachments.length === 0 && (
                <p className="muted">
                  This activity has no text or attachments.
                </p>
              )}
          </div>
          <div className="drawer-footer">
            <div className="push" />
            <Button className="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }
  if (type === "Notifications")
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="crm-dialog-content modal">
          <div className="modal-head">
            <h2>Notifications</h2>
            <Button onClick={onClose}>×</Button>
          </div>
          <div className="form-body">
            {db.tasks
              .filter((t) => t.status !== "Completed" && t.dueDate <= today)
              .map((t) => (
                <div className="notification-row" key={t.id}>
                  <b>{t.title}</b>
                  <small>
                    {t.dueDate < today ? "Overdue" : "Due today"} · {t.dueDate}
                  </small>
                </div>
              ))}
            {!db.tasks.some(
              (t) => t.status !== "Completed" && t.dueDate <= today,
            ) && <p className="muted">You're all caught up.</p>}
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={
          type === "Contact"
            ? "crm-sheet contact-sheet contact-sheet-left"
            : type === "Deal"
              ? "crm-sheet deal-sheet"
              : "crm-sheet"
        }
      >
        <aside className="drawer form-drawer">
          <div className="drawer-top">
            <span>
              {item?.id ? "EDIT" : "NEW"} {type.toUpperCase()}
            </span>
            <Button onClick={onClose}>×</Button>
          </div>
          <div className="drawer-content">
            <h2>
              {item?.id ? "Edit" : "Create"} {type.toLowerCase()}
            </h2>
            <p className="muted">
              Add the details below and save your changes.
            </p>
            {type === "Company" && (
              <>
                {field("Company name", "name", "Company name")}
                {field("Website", "website", "www.example.com")}
                {field("Phone", "phone", "Phone number")}
                {field("Industry", "industry", "Industry")}
                {field("City", "city", "City, Country")}
                <Label>
                  Description
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </Label>
                <section className="company-record-section">
                  <div className="company-record-heading">
                    <div>
                      <h3>Product Mix</h3>
                      <p className="muted">
                        Products manufactured by this company.
                      </p>
                    </div>
                    <Button
                      type="button"
                      className="outline"
                      onClick={() =>
                        set("production", [
                          ...(form.production || []),
                          {
                            id: uid(),
                            product: "",
                            quantity: "",
                            period: "day",
                          },
                        ])
                      }
                    >
                      ＋ Add product
                    </Button>
                  </div>
                  {(form.production || []).map(
                    (entry: ProductionRecord, index: number) => (
                      <div className="company-record-row" key={entry.id}>
                        <Label>
                          Product
                          <Input
                            value={entry.product || ""}
                            placeholder="e.g. T-shirts"
                            onChange={(e) =>
                              set(
                                "production",
                                (form.production || []).map(
                                  (x: ProductionRecord, i: number) =>
                                    i === index
                                      ? { ...x, product: e.target.value }
                                      : x,
                                ),
                              )
                            }
                          />
                        </Label>
                        <Label>
                          Quantity (optional)
                          <Input
                            type="number"
                            min="1"
                            value={entry.quantity ?? ""}
                            placeholder="2000"
                            onChange={(e) =>
                              set(
                                "production",
                                (form.production || []).map(
                                  (x: ProductionRecord, i: number) =>
                                    i === index
                                      ? { ...x, quantity: e.target.value }
                                      : x,
                                ),
                              )
                            }
                          />
                        </Label>
                        <Label>
                          Period
                          <Select
                            value={entry.period || "day"}
                            onValueChange={(v) =>
                              set(
                                "production",
                                (form.production || []).map(
                                  (x: ProductionRecord, i: number) =>
                                    i === index ? { ...x, period: v } : x,
                                ),
                              )
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="day">Per day</SelectItem>
                              <SelectItem value="week">Per week</SelectItem>
                              <SelectItem value="month">Per month</SelectItem>
                              <SelectItem value="year">Per year</SelectItem>
                            </SelectContent>
                          </Select>
                        </Label>
                        <Button
                          type="button"
                          className="outline company-record-remove"
                          onClick={() =>
                            set(
                              "production",
                              (form.production || []).filter(
                                (_: ProductionRecord, i: number) => i !== index,
                              ),
                            )
                          }
                        >
                          ×
                        </Button>
                      </div>
                    ),
                  )}
                  {!(form.production || []).length && (
                    <p className="company-record-empty">
                      No production records added.
                    </p>
                  )}
                </section>
                <section className="company-record-section">
                  <div className="company-record-heading">
                    <div>
                      <h3>Present machines</h3>
                      <p className="muted">
                        Machines currently available in the factory.
                      </p>
                    </div>
                    <Button
                      type="button"
                      className="outline"
                      onClick={() =>
                        set("machines", [
                          ...(form.machines || []),
                          { id: uid(), name: "", quantity: "" },
                        ])
                      }
                    >
                      ＋ Add machine
                    </Button>
                  </div>
                  {(form.machines || []).map(
                    (entry: MachineRecord, index: number) => (
                      <div
                        className="company-record-row machine-row"
                        key={entry.id}
                      >
                        <Label>
                          Machine name
                          <Input
                            value={entry.name || ""}
                            placeholder="e.g. Single Needle Machines"
                            onChange={(e) =>
                              set(
                                "machines",
                                (form.machines || []).map(
                                  (x: MachineRecord, i: number) =>
                                    i === index
                                      ? { ...x, name: e.target.value }
                                      : x,
                                ),
                              )
                            }
                          />
                        </Label>
                        <Label>
                          Quantity
                          <Input
                            type="number"
                            min="0"
                            value={entry.quantity ?? ""}
                            placeholder="4"
                            onChange={(e) =>
                              set(
                                "machines",
                                (form.machines || []).map(
                                  (x: MachineRecord, i: number) =>
                                    i === index
                                      ? { ...x, quantity: e.target.value }
                                      : x,
                                ),
                              )
                            }
                          />
                        </Label>
                        <Button
                          type="button"
                          className="outline company-record-remove"
                          onClick={() =>
                            set(
                              "machines",
                              (form.machines || []).filter(
                                (_: MachineRecord, i: number) => i !== index,
                              ),
                            )
                          }
                        >
                          ×
                        </Button>
                      </div>
                    ),
                  )}
                  {!(form.machines || []).length && (
                    <p className="company-record-empty">
                      No machine records added.
                    </p>
                  )}
                </section>
              </>
            )}
            {type === "Contact" && (
              <>
                <div className="form-two">
                  {field("First name", "firstName", "First name")}
                  {field("Last name", "lastName", "Last name")}
                </div>
                {field("Email", "email", "name@company.com", "email")}
                {field("Phone", "phone", "Phone number")}
                {field("Job title", "title", "Job title")}
                {searchableCompany()}
                <section className="contact-location-section">
                  <h3>Location</h3>
                  <p className="muted">Choose one location source. Only one value can be saved.</p>
                  <div className="contact-location-mobile">
                    <Label>
                      Location method
                      <Select value={form.locationSource || "manual"} onValueChange={(v) => setForm((f: any) => ({ ...f, locationSource: v, locationLink: v === "manual" ? f.locationLink || "" : "", locationCoordinates: v === "current" ? f.locationCoordinates || "" : "" }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="manual">Add location link manually</SelectItem>
                          <SelectItem value="current">Pick current location</SelectItem>
                        </SelectContent>
                      </Select>
                    </Label>
                  </div>
                  {(form.locationSource || "manual") === "manual" ? field("Map location link", "locationLink", "Paste Google Maps link") : (
                    <div className="contact-current-location">
                      <Button type="button" className="outline" onClick={() => {
                        if (!navigator.geolocation) { sonnerToast.error("Location is not supported on this device."); return; }
                        navigator.geolocation.getCurrentPosition(
                          (position) => set("locationCoordinates", position.coords.latitude + "," + position.coords.longitude),
                          () => sonnerToast.error("Could not access your location. Check browser permission and try again."),
                          { enableHighAccuracy: true, timeout: 12000 }
                        );
                      }}>Pick current location</Button>
                      {form.locationCoordinates && <a href={"https://www.google.com/maps?q=" + encodeURIComponent(form.locationCoordinates)} target="_blank" rel="noreferrer">{form.locationCoordinates}</a>}
                    </div>
                  )}
                </section>
                <section className="contact-tags-section">
                  <h3>Tags</h3>
                  <div className="contact-tag-options">
                    {(db.contactTags || []).map((tag: string) => (
                      <Button key={tag} type="button" className={(form.tags || []).includes(tag) ? "contact-tag-option selected" : "contact-tag-option"} onClick={() => set("tags", (form.tags || []).includes(tag) ? form.tags.filter((x: string) => x !== tag) : [...(form.tags || []), tag])}>{tag}</Button>
                    ))}
                    {(form.tags || []).filter((tag: string) => !(db.contactTags || []).includes(tag)).map((tag: string) => (
                      <Button key={tag} type="button" className="contact-tag-option selected" onClick={() => set("tags", form.tags.filter((x: string) => x !== tag))}>{tag}</Button>
                    ))}
                  </div>
                  <div className="contact-tag-create">
                    <Input value={newContactTag} onChange={(e) => setNewContactTag(e.target.value)} placeholder="Search or create a tag..." onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const tag = newContactTag.trim(); if (tag && !(form.tags || []).includes(tag)) set("tags", [...(form.tags || []), tag]); setNewContactTag(""); } }} />
                    <Button type="button" className="outline" onClick={() => { const tag = newContactTag.trim(); if (tag && !(form.tags || []).includes(tag)) set("tags", [...(form.tags || []), tag]); setNewContactTag(""); }}>Add tag</Button>
                  </div>
                </section>
              </>
            )}
            {type === "Product" && (
              <>
                {field("Product name", "name", "Product name")}
                {field("Product code", "code", "SKU / code")}
                {field("Price", "price", "0", "number")}
                <Label>
                  Description
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </Label>
              </>
            )}
            {type === "Deal" && (
              <>
                {field("Deal name", "name", "Deal name")}
                {select(
                  "Pipeline",
                  "pipelineId",
                  db.pipelines.map((p) => ({ value: p.id, label: p.name })),
                )}
                {select(
                  "Company",
                  "companyId",
                  db.companies.map((c) => ({ value: c.id, label: c.name })),
                )}
                <Button
                  className="inline-create"
                  onClick={() => onCreate("Company")}
                >
                  ＋ New company
                </Button>
                {multi(
                  "Contacts",
                  "contactIds",
                  db.contacts
                    .filter(
                      (c) => !form.companyId || c.companyId === form.companyId,
                    )
                    .map((c) => ({
                      id: c.id,
                      label: c.firstName + " " + c.lastName,
                    })),
                )}
                {multi(
                  "Products",
                  "productIds",
                  db.products.map((p) => ({ id: p.id, label: p.name })),
                )}
                <div className="form-two">
                  {field("Deal value (₹)", "value", "0", "number")}
                  {select(
                    "Stage",
                    "stage",
                    stages.map((s) => ({ value: s, label: s })),
                  )}
                </div>
                <div className="form-two">
                  {field("Closing date", "closingDate", "", "date")}
                  {field("Owner", "owner", "Owner")}
                </div>
                {field("Lead source", "source", "Source")}
                <Label>
                  Notes
                  <Textarea
                    value={form.notes || ""}
                    onChange={(e) => set("notes", e.target.value)}
                  />
                </Label>
              </>
            )}
            {type === "Task" && (
              <>
                {field("Task name", "title", "What needs to be done?")}
                {field("Due date", "dueDate", "", "date")}
                <div className="form-two">
                  {select(
                    "Status",
                    "status",
                    ["Not started", "In progress", "Completed", "Deferred"].map(
                      (s) => ({ value: s, label: s }),
                    ),
                  )}
                  {select(
                    "Priority",
                    "priority",
                    ["Low", "Normal", "High"].map((s) => ({
                      value: s,
                      label: s,
                    })),
                  )}
                </div>
                {select(
                  "Company",
                  "companyId",
                  db.companies.map((c) => ({ value: c.id, label: c.name })),
                )}
                {multi(
                  "Contacts",
                  "contactIds",
                  db.contacts.map((c) => ({
                    id: c.id,
                    label: c.firstName + " " + c.lastName,
                  })),
                )}
                {multi(
                  "Products",
                  "productIds",
                  db.products.map((p) => ({ id: p.id, label: p.name })),
                )}
                <Label>
                  Notes
                  <Textarea
                    value={form.notes || ""}
                    onChange={(e) => set("notes", e.target.value)}
                  />
                </Label>
              </>
            )}
          </div>
          <div className="drawer-footer">
            {item?.id && (
              <ConfirmAction
                trigger={<Button className="danger-text">Delete</Button>}
                title={"Delete " + type.toLowerCase() + "?"}
                description={
                  "This " +
                  type.toLowerCase() +
                  " will be permanently removed from CRM-X."
                }
                confirmLabel={"Delete " + type.toLowerCase()}
                onConfirm={() => onDelete(type, item.id)}
              />
            )}
            <div className="push" />
            <Button className="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button className="primary" onClick={save}>
              Save {type.toLowerCase()}
            </Button>
          </div>
        </aside>
      </DialogContent>
    </Dialog>
  );
}

function reportEscape(value: any) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function reportDate(value: string) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}
function exportManagementReport(
  db: DB,
  mode: "full" | "weekly" | "today",
  selectedPipelineIds: string[],
) {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const moneyText = (n: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(n || 0);
  const companyName = (id: string) =>
    db.companies.find((c) => c.id === id)?.name || "—";
  const pipelineName = (id: string) =>
    db.pipelines.find((p) => p.id === id)?.name || "—";
  const selectedPipelines = db.pipelines.filter((p) =>
    selectedPipelineIds.includes(p.id),
  );
  const pipelineIdForEvent = (e: AuditEvent) =>
    String(
      e.after?.pipelineId ||
        e.before?.pipelineId ||
        db.deals.find((d) => d.id === e.recordId)?.pipelineId ||
        (e.entity === "Pipeline" ? e.recordId : ""),
    );
  const filterPipelineEvents = (items: AuditEvent[]) =>
    items.filter((e) =>
      e.entity === "Deal"
        ? selectedPipelineIds.includes(pipelineIdForEvent(e))
        : e.entity === "Pipeline"
          ? selectedPipelineIds.includes(e.recordId)
          : true,
    );
  const events = filterPipelineEvents(
    (db.auditLog || [])
      .filter((e) => {
        const t = new Date(e.at).getTime();
        return Number.isFinite(t) && t >= since.getTime() && t <= now.getTime();
      })
      .sort((a, b) => a.at.localeCompare(b.at)),
  );
  const groupedPipelineEvents = (items: AuditEvent[]) =>
    selectedPipelines.map((p) => ({
      pipeline: p,
      events: items.filter(
        (e) =>
          (e.entity === "Deal" || e.entity === "Pipeline") &&
          pipelineIdForEvent(e) === p.id,
      ),
    }));
  const workspaceEvents = (items: AuditEvent[]) =>
    items.filter((e) => e.entity !== "Deal" && e.entity !== "Pipeline");
  const dateStamp = now.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const section = (title: string, body: string) =>
    "<h2>" + reportEscape(title) + "</h2>" + body;
  const table = (headers: string[], rows: any[][]) =>
    "<table><thead><tr>" +
    headers.map((h) => "<th>" + reportEscape(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    (rows.length
      ? rows
          .map(
            (row) =>
              "<tr>" +
              row
                .map(
                  (cell) =>
                    "<td>" +
                    reportEscape(
                      cell === null || cell === undefined || cell === ""
                        ? "—"
                        : cell,
                    ) +
                    "</td>",
                )
                .join("") +
              "</tr>",
          )
          .join("")
      : '<tr><td colspan="' +
        headers.length +
        '" class="empty">No records to display</td></tr>') +
    "</tbody></table>";
  let content = "";
  if (mode === "full") {
    const reportDeals = db.deals.filter((d) =>
      selectedPipelineIds.includes(d.pipelineId),
    );
    const openDeals = reportDeals.filter(
      (d) => !["Won", "Lost"].includes(d.stage),
    );
    const overdue = db.tasks.filter(
      (t) => t.status !== "Completed" && t.dueDate < today,
    );
    content +=
      '<div class="summary-grid"><div><span>Companies</span><b>' +
      db.companies.length +
      "</b></div><div><span>Contacts</span><b>" +
      db.contacts.length +
      "</b></div><div><span>Total deals</span><b>" +
      reportDeals.length +
      "</b></div><div><span>Open pipeline value</span><b>" +
      reportEscape(moneyText(openDeals.reduce((n, d) => n + d.value, 0))) +
      "</b></div><div><span>Open tasks</span><b>" +
      db.tasks.filter((t) => t.status !== "Completed").length +
      "</b></div><div><span>Overdue tasks</span><b>" +
      overdue.length +
      "</b></div></div>";
    content += section(
      "Executive overview",
      "<p>This report presents the current CRM-X sales workspace status as of " +
        reportEscape(dateStamp) +
        ". It includes the selected pipelines and their deals, alongside all workspace accounts, contacts, products and tasks.</p>",
    );
    content += section(
      "Pipeline summary",
      table(
        ["Pipeline", "Deals", "Open value", "Won", "Lost"],
        selectedPipelines.map((p) => {
          const ds = reportDeals.filter((d) => d.pipelineId === p.id);
          return [
            p.name,
            ds.length,
            moneyText(
              ds
                .filter((d) => !["Won", "Lost"].includes(d.stage))
                .reduce((n, d) => n + d.value, 0),
            ),
            ds.filter((d) => d.stage === "Won").length,
            ds.filter((d) => d.stage === "Lost").length,
          ];
        }),
      ),
    );
    selectedPipelines.forEach((p) => {
      const ds = reportDeals.filter((d) => d.pipelineId === p.id);
      content += section(
        "Deals — " + p.name,
        table(
          ["Deal", "Company", "Stage", "Value", "Expected close", "Owner"],
          ds.map((d) => [
            d.name,
            companyName(d.companyId),
            d.stage,
            moneyText(d.value),
            reportDate(d.closingDate),
            d.owner || "—",
          ]),
        ),
      );
    });
    content += section(
      "Companies",
      table(
        ["Company", "Industry", "Location", "Phone", "Website"],
        db.companies.map((c) => [
          c.name,
          c.industry,
          c.city,
          c.phone,
          c.website,
        ]),
      ),
    );
    content += section(
      "Contacts",
      table(
        ["Contact", "Company", "Job title", "Email", "Phone"],
        db.contacts.map((c) => [
          [c.firstName, c.lastName].filter(Boolean).join(" "),
          companyName(c.companyId),
          c.title,
          c.email,
          c.phone,
        ]),
      ),
    );
    content += section(
      "Products and solutions",
      table(
        ["Product", "Code", "Price", "Description"],
        db.products.map((p) => [
          p.name,
          p.code,
          moneyText(p.price),
          p.description,
        ]),
      ),
    );
    content += section(
      "Tasks and activities",
      table(
        ["Task", "Due date", "Status", "Priority", "Company"],
        db.tasks.map((t) => [
          t.title,
          reportDate(t.dueDate),
          t.status,
          t.priority,
          companyName(t.companyId),
        ]),
      ),
    );
    content += section(
      "Pipeline activity logs",
      "<p>Recorded activity is separated by selected pipeline.</p>",
    );
    groupedPipelineEvents(db.auditLog || []).forEach(
      ({ pipeline, events: items }) => {
        content += section(
          "Activity — " + pipeline.name,
          table(
            ["Date", "Record", "Activity", "Details"],
            items.map((e) => [reportDate(e.at), e.title, e.action, e.details]),
          ),
        );
      },
    );
    content += section(
      "Other workspace activity logs",
      table(
        ["Date", "Record type", "Record", "Activity", "Details"],
        workspaceEvents(db.auditLog || []).map((e) => [
          reportDate(e.at),
          e.entity,
          e.title,
          e.action,
          e.details,
        ]),
      ),
    );
  } else if (mode === "today") {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0,
      0,
    );
    const events = filterPipelineEvents(
      (db.auditLog || [])
        .filter((e) => {
          const t = new Date(e.at).getTime();
          return (
            Number.isFinite(t) && t >= start.getTime() && t <= now.getTime()
          );
        })
        .sort((a, b) => a.at.localeCompare(b.at)),
    );
    const startLabel = start.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const endLabel = now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const eventTime = (value: string) => {
      const d = new Date(value);
      return Number.isNaN(d.getTime())
        ? "—"
        : d.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
    };
    const countFor = (entity: string) =>
      events.filter((e) => e.entity === entity).length;
    content +=
      '<p class="period">Reporting period: ' +
      reportEscape(dateStamp) +
      " · " +
      reportEscape(startLabel) +
      " to " +
      reportEscape(endLabel) +
      " (local time)</p>";
    content +=
      '<div class="summary-grid"><div><span>Total activities and logs</span><b>' +
      events.length +
      "</b></div><div><span>Deals</span><b>" +
      countFor("Deal") +
      "</b></div><div><span>Tasks</span><b>" +
      countFor("Task") +
      "</b></div><div><span>Contacts</span><b>" +
      countFor("Contact") +
      "</b></div><div><span>Companies</span><b>" +
      countFor("Company") +
      "</b></div><div><span>Products and pipelines</span><b>" +
      (countFor("Product") + countFor("Pipeline")) +
      "</b></div></div>";
    content += section(
      "Today's activity and audit log",
      "<p>All activity recorded by CRM-X from 12:00 noon until " +
        reportEscape(endLabel) +
        " today. Pipeline activities are separated below; all other workspace activity remains included.</p>",
    );
    groupedPipelineEvents(events).forEach(({ pipeline, events: items }) => {
      content += section(
        "Pipeline activity — " + pipeline.name,
        table(
          ["Time", "Record", "Activity", "Details"],
          items.map((e) => [
            eventTime(e.at),
            e.title,
            e.action === "stage_changed" ? "Stage changed" : e.action,
            e.details,
          ]),
        ),
      );
    });
    content += section(
      "Other workspace activity",
      table(
        ["Time", "Record type", "Record", "Activity", "Details"],
        workspaceEvents(events).map((e) => [
          eventTime(e.at),
          e.entity,
          e.title,
          e.action === "status_changed" ? "Status changed" : e.action,
          e.details,
        ]),
      ),
    );
    if (!events.length)
      content +=
        '<p class="empty-note">No CRM activity has been recorded today since 12:00 noon.</p>';
  } else {
    content +=
      '<p class="period">Reporting period: ' +
      reportEscape(reportDate(since.toISOString())) +
      " to " +
      reportEscape(dateStamp) +
      "</p>";
    const added = (entity: string) =>
      events.filter((e) => e.entity === entity && e.action === "created");
    const changed = events.filter(
      (e) => e.entity === "Deal" && e.action === "stage_changed",
    );
    const taskEvents = events.filter((e) => e.entity === "Task");
    content +=
      '<div class="summary-grid"><div><span>New companies</span><b>' +
      added("Company").length +
      "</b></div><div><span>New contacts</span><b>" +
      added("Contact").length +
      "</b></div><div><span>New deals</span><b>" +
      added("Deal").length +
      "</b></div><div><span>Pipeline stage changes</span><b>" +
      changed.length +
      "</b></div><div><span>Task updates</span><b>" +
      taskEvents.length +
      "</b></div><div><span>Total recorded events</span><b>" +
      events.length +
      "</b></div></div>";
    content += section(
      "Weekly activity summary",
      "<p>This report lists CRM activity recorded during the last seven days. Only changes captured by CRM-X are included.</p>",
    );
    content += section(
      "New companies",
      table(
        ["Company", "Industry", "Location", "Recorded"],
        added("Company").map((e) => {
          const c = db.companies.find((x) => x.id === e.recordId);
          return [
            e.title,
            c?.industry || "—",
            c?.city || "—",
            reportDate(e.at),
          ];
        }),
      ),
    );
    content += section(
      "New contacts",
      table(
        ["Contact", "Company", "Job title", "Recorded"],
        added("Contact").map((e) => {
          const c = db.contacts.find((x) => x.id === e.recordId);
          return [
            e.title,
            c ? companyName(c.companyId) : "—",
            c?.title || "—",
            reportDate(e.at),
          ];
        }),
      ),
    );
    groupedPipelineEvents(events).forEach(({ pipeline, events: items }) => {
      content += section(
        "Pipeline activity — " + pipeline.name,
        table(
          ["Deal / record", "Activity", "Details", "Date"],
          items.map((e) => [
            e.title,
            e.action === "created"
              ? "Created"
              : e.action === "stage_changed"
                ? "Stage changed"
                : e.action,
            e.details,
            reportDate(e.at),
          ]),
        ),
      );
    });
    content += section(
      "Tasks and activities",
      table(
        ["Task", "Activity", "Details", "Date"],
        taskEvents.map((e) => [
          e.title,
          e.action === "created"
            ? "Task created"
            : e.action === "status_changed"
              ? "Status changed"
              : e.action,
          e.details,
          reportDate(e.at),
        ]),
      ),
    );
    content += section(
      "Other recorded activity",
      table(
        ["Record type", "Record", "Activity", "Details", "Date"],
        workspaceEvents(events)
          .filter((e) => e.entity !== "Task")
          .map((e) => [
            e.entity,
            e.title,
            e.action,
            e.details,
            reportDate(e.at),
          ]),
      ),
    );
    if (!events.length)
      content +=
        '<p class="empty-note">No CRM changes have been recorded in this reporting period. Activity tracking starts when changes are made after this feature is deployed.</p>';
  }
  const title =
    mode === "full"
      ? "CRM-X — Full Management Report"
      : mode === "today"
        ? "CRM-X — Today's Activity Report"
        : "CRM-X — Last 7 Days Activity Report";
  const html =
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    reportEscape(title) +
    '</title><style>@page{size:A4;margin:18mm}body{font-family:Lato,Arial,sans-serif;color:#25332c;font-size:10pt;line-height:1.5}h1{font-size:24pt;color:#23734c;margin:0 0 5pt}h2{font-size:14pt;color:#23734c;border-bottom:1px solid #d9e4dd;padding-bottom:5pt;margin:22pt 0 8pt}.subtitle{color:#6c7971;font-size:10pt;margin-bottom:18pt}.period{background:#f1f6f2;padding:9pt}.summary-grid{display:table;width:100%;border-collapse:separate;border-spacing:5pt;margin:12pt 0}.summary-grid div{display:table-cell;background:#f1f6f2;padding:9pt;width:16.66%;vertical-align:top}.summary-grid span{display:block;color:#65736a;font-size:8pt}.summary-grid b{display:block;font-size:13pt;margin-top:3pt}table{width:100%;border-collapse:collapse;margin:7pt 0 16pt;page-break-inside:auto}thead{display:table-header-group}tr{page-break-inside:avoid}th{background:#eaf1ec;color:#34473b;text-align:left;font-weight:700}th,td{border:1px solid #dce5de;padding:6pt 7pt;vertical-align:top;font-size:8.5pt}.empty,.empty-note{color:#77827d;font-style:italic}.footer{border-top:1px solid #dce5de;margin-top:28pt;padding-top:8pt;color:#7b877f;font-size:8pt}</style><link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&display=swap" rel="stylesheet"></head><body><h1>' +
    reportEscape(title) +
    '</h1><div class="subtitle">Prepared ' +
    reportEscape(dateStamp) +
    " · CRM-X Sales Workspace</div>" +
    content +
    '<div class="footer">Confidential · Prepared from CRM-X workspace records · ' +
    reportEscape(dateStamp) +
    "</div></body></html>";
  download(
    mode === "full"
      ? "crm-x-full-management-report.doc"
      : mode === "today"
        ? "crm-x-todays-report.doc"
        : "crm-x-last-7-days-report.doc",
    html,
    "application/msword;charset=utf-8",
  );
}
function exportCSV(rows: any[], name: string) {
  const keys = Object.keys(rows[0] || {});
  const csv = [
    keys.join(","),
    ...rows.map((r) =>
      keys
        .map(
          (k) =>
            '"' +
            String(Array.isArray(r[k]) ? r[k].join(";") : (r[k] ?? "")).replace(
              /"/g,
              '""',
            ) +
            '"',
        )
        .join(","),
    ),
  ].join("\n");
  download(name + ".csv", csv, "text/csv");
}
function download(name: string, content: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
export default App;
