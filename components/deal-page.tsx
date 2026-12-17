"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  FileText,
  Paperclip,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import { toast } from "sonner";
import PageSkeleton from "@/components/page-skeleton";

type Attachment = { name: string; dataUrl: string; type: string };
type DealNote = {
  id: string;
  dealId: string;
  text: string;
  at: string;
  attachments: Attachment[];
};
type Deal = {
  id: string;
  name: string;
  companyId: string;
  contactIds: string[];
  productIds: string[];
  pipelineId: string;
  stage: string;
  value: number;
  closingDate: string;
  owner: string;
  source: string;
  notes: string;
};
type DB = {
  pipelines: any[];
  deals: Deal[];
  companies: any[];
  contacts: any[];
  products: any[];
  tasks: any[];
  auditLog: any[];
  dealNotes?: DealNote[];
  [key: string]: any;
};
const stages = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
const uid = () => Math.random().toString(36).slice(2, 10);
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
const initials = (value: string) =>
  value
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export default function DealPage({
  pipelineSlug,
  dealSlug,
  embedded = false,
}: {
  pipelineSlug: string;
  dealSlug: string;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [db, setDb] = useState<DB | null>(null);
  const [loadError, setLoadError] = useState("");
  const [deal, setDeal] = useState<Deal | null>(null);
  const [pipeline, setPipeline] = useState<any>(null);
  const [tab, setTab] = useState("discussion");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Deal>>({});
  const [noteText, setNoteText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Attachment | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/crm-data", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || "Could not load CRM data.");
        const workspace = result.db as DB;
        const foundPipeline = workspace.pipelines.find(
          (item) => slugify(item.name) === pipelineSlug,
        );
        const foundDeal = workspace.deals.find(
          (item) =>
            item.pipelineId === foundPipeline?.id &&
            slugify(item.name) + "-" + slugify(item.id) === dealSlug,
        );
        if (!foundPipeline || !foundDeal)
          throw new Error(
            "This deal could not be found. It may have been renamed or deleted.",
          );
        if (cancelled) return;
        setDb(workspace);
        setPipeline(foundPipeline);
        setDeal(foundDeal);
        setForm({ ...foundDeal });
      } catch (error: any) {
        if (!cancelled) {
          setLoadError(error.message || "Could not open this deal.");
          toast.error(error.message || "Could not open this deal.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pipelineSlug, dealSlug]);

  useEffect(() => {
    if (!db) return;
    const root = document.documentElement;
    root.classList.toggle("dark", db.theme === "dark");
    root.style.setProperty("--primary", db.accent || "#16a36a");
    root.style.setProperty("--ring", db.accent || "#16a36a");
    root.style.setProperty("--accent", db.accent || "#16a36a");
    root.style.setProperty(
      "--accent-ui",
      db.theme === "dark" ? "#26312b" : "#edf3ef",
    );
  }, [db?.theme, db?.accent]);

  const company = useMemo(
    () => db?.companies.find((item) => item.id === deal?.companyId),
    [db, deal],
  );
  const notes = useMemo(
    () =>
      (db?.dealNotes || [])
        .filter((note) => note.dealId === deal?.id)
        .sort((a, b) => b.at.localeCompare(a.at)),
    [db, deal],
  );
  const updateField = (key: keyof Deal, value: any) =>
    setForm((current) => ({ ...current, [key]: value }));

  const persist = async (next: DB, successMessage: string) => {
    const response = await fetch("/api/crm-data", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "Could not save changes to GitHub.");
    setDb(next);
    const current = next.deals.find((item) => item.id === deal?.id);
    if (current) {
      setDeal(current);
      setForm({ ...current });
    }
    toast.success(successMessage);
  };

  const saveDetails = async () => {
    if (!db || !deal) return;
    if (!String(form.name || "").trim()) {
      toast.error("Please enter a deal name.");
      return;
    }
    setBusy(true);
    try {
      const nextDeal = {
        ...deal,
        ...form,
        name: String(form.name).trim(),
        value: Number(form.value || 0),
        contactIds: form.contactIds || [],
        productIds: form.productIds || [],
      } as Deal;
      const next = {
        ...db,
        deals: db.deals.map((item) => (item.id === deal.id ? nextDeal : item)),
        auditLog: [
          ...(db.auditLog || []),
          {
            id: uid(),
            at: new Date().toISOString(),
            entity: "Deal",
            action: "updated",
            recordId: deal.id,
            title: nextDeal.name,
            details: "Deal details updated",
            before: deal,
            after: nextDeal,
          },
        ],
      };
      await persist(next, "Deal details saved.");
      setEditing(false);
      const nextPipeline = db.pipelines.find(
        (item) => item.id === nextDeal.pipelineId,
      );
      if (
        nextPipeline &&
        (nextDeal.pipelineId !== deal.pipelineId || nextDeal.name !== deal.name)
      ) {
        window.location.href =
          "/" +
          slugify(nextPipeline.name) +
          "/" +
          slugify(nextDeal.name) +
          "-" +
          slugify(nextDeal.id);
      }
    } catch (error: any) {
      toast.error(error.message || "Could not save deal details.");
    } finally {
      setBusy(false);
    }
  };

  const addNote = async () => {
    if (!db || !deal || (!noteText.trim() && !files.length)) return;
    setBusy(true);
    try {
      const attachments = await Promise.all(
        files.map(
          (file) =>
            new Promise<Attachment>((resolve, reject) => {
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
      const note: DealNote = {
        id: uid(),
        dealId: deal.id,
        text: noteText.trim(),
        at: new Date().toISOString(),
        attachments,
      };
      const next = {
        ...db,
        dealNotes: [note, ...(db.dealNotes || [])],
        auditLog: [
          ...(db.auditLog || []),
          {
            id: uid(),
            at: note.at,
            entity: "Deal",
            action: "activity_added",
            recordId: deal.id,
            title: deal.name,
            details: note.text || "Attachment added to deal discussion",
            noteId: note.id,
          },
        ],
      };
      await persist(next, "Discussion record saved.");
      setNoteText("");
      setFiles([]);
    } catch (error: any) {
      toast.error(error.message || "Could not save discussion record.");
    } finally {
      setBusy(false);
    }
  };

  const deleteNote = async () => {
    if (!db || !deal || !deleteId) return;
    const note = (db.dealNotes || []).find((item) => item.id === deleteId);
    if (!note) {
      setDeleteId(null);
      return;
    }
    const next = {
      ...db,
      dealNotes: (db.dealNotes || []).filter((item) => item.id !== deleteId),
      auditLog: [
        ...(db.auditLog || []),
        {
          id: uid(),
          at: new Date().toISOString(),
          entity: "Deal",
          action: "activity_deleted",
          recordId: deal.id,
          title: deal.name,
          details:
            "Deal discussion record deleted: " +
            (note.text || "Attachment-only activity") +
            ((note.attachments || []).length
              ? " · " + (note.attachments || []).length + " attachment(s)"
              : ""),
        },
      ],
    };
    setBusy(true);
    try {
      await persist(next, "Discussion record deleted.");
    } catch (error: any) {
      toast.error(error.message || "Could not delete discussion record.");
    } finally {
      setBusy(false);
      setDeleteId(null);
    }
  };

  const handleFiles = (list: FileList | null) => {
    if (!list) return;
    const accepted = Array.from(list).filter(
      (file) =>
        file.type.startsWith("image/") || file.type === "application/pdf",
    );
    if (accepted.length !== list.length)
      toast.error("Only image and PDF files can be attached.");
    setFiles((current) => [...current, ...accepted].slice(0, 6));
  };

  const backToPipeline = () => {
    if (pipeline)
      window.location.href =
        "/pipelines?pipeline=" + encodeURIComponent(slugify(pipeline.name));
  };
  if (!db || !deal || !pipeline)
    return (
      <div
        className={
          embedded
            ? "deal-page-loading deal-page-loading-embedded"
            : "deal-page-loading"
        }
      >
        {loadError ? (
          <div>
            <b>Deal unavailable</b>
            <p>{loadError}</p>
            <Button
              className="outline"
              onClick={() => {
                window.location.href = "/pipelines";
              }}
            >
              Back to pipelines
            </Button>
          </div>
        ) : (
          <PageSkeleton page="Deal"/>
        )}
      </div>
    );

  const contacts = db.contacts.filter((item) =>
    (deal.contactIds || []).includes(item.id),
  );
  const products = db.products.filter((item) =>
    (deal.productIds || []).includes(item.id),
  );
  const fieldValue = (key: keyof Deal) => String(form[key] ?? "");
  const labelDate = (value: string) =>
    value
      ? new Date(value).toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";

  return (
    <div className={embedded ? "deal-page-embedded" : "deal-page-shell"}>
      {!embedded && (
        <header className="deal-page-topbar">
          <button
            className="deal-page-brand"
            onClick={() => {
              window.location.href = "/pipelines";
            }}
          >
            <span className="deal-page-brandmark">x</span>
            <b>{db.brand || "CRM-X"}</b>
          </button>
          <span className="deal-page-topbar-label">SALES WORKSPACE</span>
        </header>
      )}
      <div
        className={
          embedded ? "deal-page-main deal-page-main-embedded" : "deal-page-main"
        }
      >
        <nav className="deal-breadcrumb" aria-label="Breadcrumb">
          <span>Pipeline</span>
          <span className="deal-breadcrumb-separator">›</span>
          <a
            href={
              "/pipelines?pipeline=" +
              encodeURIComponent(slugify(pipeline.name))
            }
            onClick={(event) => {
              event.preventDefault();
              router.push(
                "/pipelines?pipeline=" +
                  encodeURIComponent(slugify(pipeline.name)),
              );
            }}
          >
            {pipeline.name}
          </a>
          <span className="deal-breadcrumb-separator">›</span>
          <b>{deal.name}</b>
        </nav>
        <div className="deal-page-heading">
          <div>
            <div className="deal-page-eyebrow hidden">
              {pipeline.name} · #{deal.id.toUpperCase()}
            </div>
            <h1 className="hidden">{pipeline.name}</h1>
            <p className="">
              <span className="font-black text-3xl text-white dark:text-black">
                {deal.name}
                {company ? " · " + company.name : ""}
              </span>
            </p>
          </div>
          <div className="deal-page-heading-actions">
            <Button className="outline" onClick={backToPipeline}>
              <ArrowLeft size={15} /> Back to pipeline
            </Button>
            <Button
              className="primary"
              onClick={() => {
                setForm({ ...deal });
                setEditing(true);
              }}
            >
              <Pencil size={15} /> Edit deal
            </Button>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="deal-page-tabs">
            <TabsTrigger value="discussion">Discussion</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "discussion" && (
          <div className="deal-discussion-layout">
            <section className="deal-discussion-composer">
              <div className="deal-section-heading">
                <div>
                  <h2>Discussion</h2>
                  <p>
                    Keep calls, meetings, follow-ups and files related to this
                    deal in one place.
                  </p>
                </div>
              </div>
              <Textarea
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                placeholder="Add a note about this deal..."
                rows={4}
              />
              <div className="deal-composer-footer">
                <label className="deal-attach-button">
                  <Paperclip size={16} /> Attach images / PDFs
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    hidden
                    onChange={(event) => handleFiles(event.target.files)}
                  />
                </label>
                <span>
                  {files.length
                    ? files.length + " file(s) selected"
                    : "Images or PDFs · Up to 6 files"}
                </span>
                <div className="deal-spacer" />
                <Button
                  className="primary"
                  disabled={busy || (!noteText.trim() && !files.length)}
                  onClick={addNote}
                >
                  {busy ? "Saving..." : "Save record"}
                </Button>
              </div>
              {files.length > 0 && (
                <div className="deal-selected-files">
                  {files.map((file, index) => (
                    <div key={file.name + index}>
                      <FileText size={15} />
                      <span>{file.name}</span>
                      <button
                        onClick={() =>
                          setFiles((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                        aria-label={"Remove " + file.name}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="deal-discussion-timeline">
              <div className="deal-section-heading">
                <div>
                  <h2>Activity timeline</h2>
                  <p>{notes.length} record(s)</p>
                </div>
              </div>
              {notes.length ? (
                notes.map((note) => (
                  <article
                    className="deal-note-entry"
                    key={note.id}
                    onDoubleClick={() => setDeleteId(note.id)}
                    title="Double-click to delete this record"
                  >
                    <div className="deal-note-entry-meta">
                      <b>{labelDate(note.at)}</b>
                      <span>Double-click to delete</span>
                    </div>
                    {note.text && <p>{note.text}</p>}
                    {note.attachments?.length > 0 && (
                      <div className="deal-note-attachments">
                        {note.attachments.map((file, index) => (
                          <button
                            type="button"
                            className="deal-note-attachment"
                            key={file.name + index}
                            onClick={() => setPreview(file)}
                          >
                            {file.type.startsWith("image/") ? (
                              <img src={file.dataUrl} alt={file.name} />
                            ) : (
                              <span className="deal-pdf-icon">
                                <FileText size={25} />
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
                <div className="deal-empty-state">
                  No discussion records yet. Add the first update above.
                </div>
              )}
            </section>
          </div>
        )}
        {tab === "details" && (
          <div className="deal-details-layout">
            <section className="deal-details-card">
              <div className="deal-section-heading">
                <div>
                  <h2>Deal information</h2>
                  <p>Core details and sales ownership.</p>
                </div>
                <Button
                  className="outline"
                  onClick={() => {
                    setForm({ ...deal });
                    setEditing(true);
                  }}
                >
                  <Pencil size={14} /> Edit
                </Button>
              </div>
              <div className="deal-details-grid">
                <div>
                  <small>Deal name</small>
                  <b>{deal.name}</b>
                </div>
                <div>
                  <small>Pipeline</small>
                  <b>{pipeline.name}</b>
                </div>
                <div>
                  <small>Company</small>
                  <b>{company?.name || "—"}</b>
                </div>
                <div>
                  <small>Stage</small>
                  <b>
                    <span className="deal-stage-pill">{deal.stage}</span>
                  </b>
                </div>
                <div>
                  <small>Deal value</small>
                  <b>{money(deal.value)}</b>
                </div>
                <div>
                  <small>Closing date</small>
                  <b>{deal.closingDate || "—"}</b>
                </div>
                <div>
                  <small>Owner</small>
                  <b>{deal.owner || "—"}</b>
                </div>
                <div>
                  <small>Lead source</small>
                  <b>{deal.source || "—"}</b>
                </div>
                <div className="deal-details-wide">
                  <small>Notes</small>
                  <p>{deal.notes || "No notes added."}</p>
                </div>
              </div>
            </section>
            <section className="deal-details-card">
              <div className="deal-section-heading">
                <div>
                  <h2>Related records</h2>
                  <p>Contacts and products linked to this deal.</p>
                </div>
              </div>
              <div className="deal-related-group">
                <h3>
                  Contacts <span>{contacts.length}</span>
                </h3>
                {contacts.length ? (
                  contacts.map((item) => (
                    <div className="deal-related-row" key={item.id}>
                      <span className="deal-related-avatar">
                        {initials(item.firstName + " " + item.lastName)}
                      </span>
                      <div>
                        <b>
                          {item.firstName} {item.lastName}
                        </b>
                        <small>
                          {item.title || "—"} · {item.email || "No email"}
                        </small>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="deal-muted">No contacts linked.</p>
                )}
              </div>
              <div className="deal-related-group">
                <h3>
                  Products <span>{products.length}</span>
                </h3>
                {products.length ? (
                  products.map((item) => (
                    <div className="deal-related-row" key={item.id}>
                      <span className="deal-product-icon">◇</span>
                      <div>
                        <b>{item.name}</b>
                        <small>{item.code || "—"}</small>
                      </div>
                      <strong>{money(item.price)}</strong>
                    </div>
                  ))
                ) : (
                  <p className="deal-muted">No products linked.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
      {editing && (
        <Dialog open onOpenChange={(open) => !open && setEditing(false)}>
          <DialogContent className="deal-edit-dialog">
            <div className="deal-edit-head">
              <div>
                <h2>Edit deal</h2>
                <p>Update the details for this opportunity.</p>
              </div>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                <X size={18} />
              </Button>
            </div>
            <div className="deal-edit-body">
              <Label>
                Deal name
                <Input
                  value={fieldValue("name")}
                  onChange={(event) => updateField("name", event.target.value)}
                />
              </Label>
              <Label>
                Pipeline
                <Select
                  value={String(form.pipelineId || deal.pipelineId)}
                  onValueChange={(value) => updateField("pipelineId", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {db.pipelines.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Label>
              <Label>
                Company
                <Select
                  value={String(form.companyId || "__none__")}
                  onValueChange={(value) =>
                    updateField("companyId", value === "__none__" ? "" : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select company" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No company</SelectItem>
                    {db.companies.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Label>
              <Label>
                Contacts
                <MultiSelect
                  value={form.contactIds || []}
                  onChange={(value) => updateField("contactIds", value)}
                  options={db.contacts
                    .filter(
                      (item) =>
                        !form.companyId || item.companyId === form.companyId,
                    )
                    .map((item) => ({
                      id: item.id,
                      label: item.firstName + " " + item.lastName,
                    }))}
                  placeholder="Select contacts"
                />
              </Label>
              <Label>
                Products
                <MultiSelect
                  value={form.productIds || []}
                  onChange={(value) => updateField("productIds", value)}
                  options={db.products.map((item) => ({
                    id: item.id,
                    label: item.name,
                  }))}
                  placeholder="Select products"
                />
              </Label>
              <div className="deal-edit-two">
                <Label>
                  Deal value (₹)
                  <Input
                    type="number"
                    min="0"
                    value={fieldValue("value")}
                    onChange={(event) =>
                      updateField("value", Number(event.target.value))
                    }
                  />
                </Label>
                <Label>
                  Stage
                  <Select
                    value={String(form.stage || "New")}
                    onValueChange={(value) => updateField("stage", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {stages.map((stage) => (
                        <SelectItem key={stage} value={stage}>
                          {stage}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Label>
              </div>
              <div className="deal-edit-two">
                <Label>
                  Closing date
                  <Input
                    type="date"
                    value={fieldValue("closingDate")}
                    onChange={(event) =>
                      updateField("closingDate", event.target.value)
                    }
                  />
                </Label>
                <Label>
                  Owner
                  <Input
                    value={fieldValue("owner")}
                    onChange={(event) =>
                      updateField("owner", event.target.value)
                    }
                  />
                </Label>
              </div>
              <Label>
                Lead source
                <Input
                  value={fieldValue("source")}
                  onChange={(event) =>
                    updateField("source", event.target.value)
                  }
                />
              </Label>
              <Label>
                Notes
                <Textarea
                  value={fieldValue("notes")}
                  onChange={(event) => updateField("notes", event.target.value)}
                  rows={4}
                />
              </Label>
            </div>
            <div className="deal-edit-footer">
              <Button className="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button className="primary" disabled={busy} onClick={saveDetails}>
                <Save size={15} /> {busy ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {preview && (
        <Dialog open onOpenChange={(open) => !open && setPreview(null)}>
          <DialogContent className="deal-attachment-dialog">
            <div className="deal-preview-head">
              <div>
                <h2>{preview.name}</h2>
                <p>
                  {preview.type === "application/pdf"
                    ? "PDF document"
                    : "Image attachment"}
                </p>
              </div>
              <Button
                className="outline"
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = preview.dataUrl;
                  link.download = preview.name;
                  link.click();
                }}
              >
                <Download size={15} /> Download
              </Button>
              <Button variant="ghost" onClick={() => setPreview(null)}>
                <X size={18} />
              </Button>
            </div>
            <div className="deal-preview-content">
              {preview.type === "application/pdf" ? (
                <iframe src={preview.dataUrl} title={preview.name} />
              ) : (
                <img src={preview.dataUrl} alt={preview.name} />
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
      <AlertDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this discussion record?</AlertDialogTitle>
            <AlertDialogDescription>
              This record and its attachments will be removed. The deletion will
              remain in All Logs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void deleteNote();
              }}
            >
              Delete record
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
