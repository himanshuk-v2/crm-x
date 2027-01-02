"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, Flag, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type TaskRecord = {
  id: string; title: string; dueDate: string;
  status: "Not started" | "In progress" | "Completed" | "Deferred";
  priority: "Low" | "Normal" | "High";
  companyId: string; contactIds: string[]; productIds: string[]; notes: string;
};
type Workspace = { tasks: TaskRecord[]; companies: any[]; contacts: any[]; products: any[] };
const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const taskSlug = (task: TaskRecord, db: Workspace) => {
  const base = slugify(task.title) || "task";
  return db.tasks.some(item => item.id !== task.id && slugify(item.title) === base) ? base + "-" + slugify(task.id) : base;
};
const personName = (contact: any) => [contact.firstName, contact.lastName].filter(Boolean).join(" ") || "Unnamed contact";

function SearchDropdown({ label, value, options, placeholder, searchPlaceholder, multiple = false, onChange }: {
  label: string; value: string | string[]; options: { value: string; label: string }[];
  placeholder: string; searchPlaceholder: string; multiple?: boolean;
  onChange: (value: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = multiple ? options.filter(option => (value as string[]).includes(option.value)) : options.find(option => option.value === value);
  const selectedLabel = multiple ? (selected as any[]).map(option => option.label).join(", ") : (selected as any)?.label;
  const filtered = options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (id: string) => {
    const current = value as string[];
    onChange(current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };
  return <Label className="task-field">
    {label}
    <div className="task-search-select">
      <button type="button" className={"task-search-trigger" + (selectedLabel ? "" : " is-placeholder")} aria-expanded={open} onClick={() => { setOpen(current => !current); setQuery(""); }}>
        <span>{selectedLabel || placeholder}</span><span className="task-select-chevron">⌄</span>
      </button>
      {open && <>
        <button type="button" className="task-dropdown-dismiss" aria-label="Close dropdown" onClick={() => setOpen(false)} />
        <div className="task-search-menu">
          <div className="task-search-input"><Search size={15}/><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={searchPlaceholder}/></div>
          <div className="task-search-options">
            {filtered.map(option => {
              const checked = multiple ? (value as string[]).includes(option.value) : value === option.value;
              return <button type="button" key={option.value} className={checked ? "task-search-option selected" : "task-search-option"} onClick={() => {
                if (multiple) toggle(option.value); else { onChange(option.value); setOpen(false); setQuery(""); }
              }}>
                <span>{option.label}</span><span>{checked ? "✓" : multiple ? "＋" : ""}</span>
              </button>;
            })}
            {!filtered.length && <p className="task-search-empty">No matching {label.toLowerCase()}.</p>}
          </div>
          {multiple && <div className="task-search-footer"><span>{(value as string[]).length} selected</span><Button type="button" className="primary" onClick={() => { setOpen(false); setQuery(""); }}>Done</Button></div>}
        </div>
      </>}
    </div>
  </Label>;
}

export function TaskFormPage(props: {
  db?: Workspace; task?: TaskRecord; taskSlug?: string; isNew?: boolean;
  onSaveTask?: (task: TaskRecord) => void; onDeleteTask?: (id: string) => void;
}) {
  if (!props.db || !props.onSaveTask || !props.onDeleteTask) return null;
  return <TaskFormPageReady {...props} db={props.db} onSaveTask={props.onSaveTask} onDeleteTask={props.onDeleteTask} />;
}

function TaskFormPageReady({ db, task, taskSlug, isNew = false, onSaveTask, onDeleteTask }: {
  db: Workspace; task?: TaskRecord; taskSlug?: string; isNew?: boolean;
  onSaveTask: (task: TaskRecord) => void; onDeleteTask: (id: string) => void;
}) {
  const router = useRouter();
  const activeTask = task || db.tasks.find(item => slugify(item.title) === taskSlug || taskSlug === slugify(item.title) + "-" + slugify(item.id));
  const [form, setForm] = useState<TaskRecord>(() => activeTask ? { ...activeTask, contactIds: [...(activeTask.contactIds || [])], productIds: [...(activeTask.productIds || [])] } : {
    id: "", title: "", dueDate: new Date().toISOString().slice(0, 10), status: "Not started",
    priority: "Normal", companyId: "", contactIds: [], productIds: [], notes: ""
  });
  const [saving, setSaving] = useState(false);
  const contacts = useMemo(() => db.contacts.filter(contact => !form.companyId || contact.companyId === form.companyId), [db.contacts, form.companyId]);
  const companies = db.companies.map(company => ({ value: company.id, label: company.name }));
  const contactOptions = contacts.map(contact => ({ value: contact.id, label: personName(contact) }));
  const set = (key: keyof TaskRecord, value: any) => setForm(current => ({ ...current, [key]: value }));
  const chooseCompany = (companyId: string) => {
    setForm(current => ({ ...current, companyId, contactIds: current.contactIds.filter(id => db.contacts.some(contact => contact.id === id && contact.companyId === companyId)) }));
  };
  const chooseContacts = (ids: string[]) => {
    const lastSelected = ids.length > form.contactIds.length ? ids.find(id => !form.contactIds.includes(id)) : undefined;
    const contact = lastSelected ? db.contacts.find(item => item.id === lastSelected) : undefined;
    const companyId = contact?.companyId || form.companyId;
    setForm(current => ({ ...current, companyId, contactIds: ids.filter(id => db.contacts.some(item => item.id === id && item.companyId === companyId)) }));
  };
  const submit = () => {
    if (!form.title.trim()) { return; }
    setSaving(true);
    onSaveTask({ ...form, title: form.title.trim(), id: form.id || "task-" + Math.random().toString(36).slice(2, 10) });
  };
  if (!isNew && !activeTask) return <div className="task-page"><button className="task-back" onClick={() => router.push("/activities")}><ArrowLeft size={15}/> Activities</button><h1>Task not found</h1><p className="muted">This task may have been deleted or its name may have changed.</p></div>;
  return <div className="task-page">
    <button className="task-back" onClick={() => router.push("/activities")}><ArrowLeft size={15}/> Activities</button>
    <div className="task-page-heading"><div><div className="eyebrow">{isNew ? "CREATE ACTIVITY" : "UPDATE ACTIVITY"}</div><h1>{isNew ? "New task" : "Edit task"}</h1><p>{isNew ? "Add a task and link it to the right company and contacts." : "Update the task details and linked records."}</p></div></div>
    <div className="task-form-layout">
      <section className="task-form-section">
        <div className="task-form-section-head"><h2>Task details</h2><p>Set the next action and when it needs to be completed.</p></div>
        <div className="task-form-grid">
          <Label className="task-field task-field-full">Task name<Input autoFocus value={form.title} onChange={event => set("title", event.target.value)} placeholder="What needs to be done?"/></Label>
          <Label className="task-field">Due date<Input type="date" value={form.dueDate} onChange={event => set("dueDate", event.target.value)}/></Label>
          <Label className="task-field">Status<Select value={form.status} onValueChange={value => set("status", value)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["Not started","In progress","Completed","Deferred"].map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></Label>
          <Label className="task-field">Priority<Select value={form.priority} onValueChange={value => set("priority", value)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["High","Normal","Low"].map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></Label>
        </div>
      </section>
      <section className="task-form-section">
        <div className="task-form-section-head"><h2>Related records</h2><p>Choose a company first, or select a contact to fill in its company automatically.</p></div>
        <div className="task-form-grid">
          <SearchDropdown label="Company" value={form.companyId} options={companies} placeholder="Select company" searchPlaceholder="Search companies..." onChange={chooseCompany}/>
          <SearchDropdown label="Contacts" value={form.contactIds} options={contactOptions} placeholder="Select contacts" searchPlaceholder="Search contacts..." multiple onChange={chooseContacts}/>
          <SearchDropdown label="Products" value={form.productIds} options={db.products.map(product => ({ value: product.id, label: product.name }))} placeholder="Select products" searchPlaceholder="Search products..." multiple onChange={ids => set("productIds", ids)}/>
        </div>
      </section>
      <section className="task-form-section">
        <div className="task-form-section-head"><h2>Notes</h2><p>Add any details that will help complete the task.</p></div>
        <Label className="task-field">Task notes<Textarea value={form.notes || ""} onChange={event => set("notes", event.target.value)} placeholder="Add notes..." /></Label>
      </section>
      <div className="task-form-actions">
        {!isNew && <Button type="button" className="danger-text" onClick={() => { if (window.confirm("Delete this task? This cannot be undone.")) onDeleteTask(form.id); }}>Delete task</Button>}
        <div className="push"/>
        <Button type="button" className="outline" onClick={() => router.push("/activities")}>Cancel</Button>
        <Button type="button" className="primary" disabled={saving || !form.title.trim()} onClick={submit}>{saving ? "Saving..." : isNew ? "Create task" : "Save changes"}</Button>
      </div>
    </div>
  </div>;
}

export function TaskDetailPage({ db, taskSlug }: { db?: Workspace; taskSlug: string }) {
  const router = useRouter();
  if (!db) return null;
  const task = db.tasks.find(item => slugify(item.title) === taskSlug || taskSlug === slugify(item.title) + "-" + slugify(item.id));
  if (!task) return <div className="task-page"><button className="task-back" onClick={() => router.push("/activities")}><ArrowLeft size={15}/> Activities</button><h1>Task not found</h1><p className="muted">This task may have been deleted or its name may have changed.</p></div>;
  const company = db.companies.find(item => item.id === task.companyId);
  const contacts = (task.contactIds || []).map(id => db.contacts.find(item => item.id === id)).filter(Boolean);
  const products = (task.productIds || []).map(id => db.products.find(item => item.id === id)).filter(Boolean);
  const priorityClass = task.priority.toLowerCase();
  return <div className="task-page">
    <button className="task-back" onClick={() => router.push("/activities")}><ArrowLeft size={15}/> Activities</button>
    <div className="task-detail-heading"><div><div className="eyebrow">TASK DETAILS</div><h1>{task.title}</h1><p>{company?.name || "No company linked"}</p></div><div className="task-detail-actions"><Button className="primary" onClick={() => router.push("/edit-task/" + taskSlug)}><Pencil size={15}/> Edit Task</Button></div></div>
    <div className="task-detail-card">
      <div className="task-detail-status"><span className={"task-detail-state " + task.status.toLowerCase().replace(" ", "-")}>{task.status}</span><span className={"task-detail-priority " + priorityClass}><Flag size={15} fill="currentColor"/> {task.priority} priority</span></div>
      <div className="task-detail-grid">
        <div><span>Due date</span><b><CalendarDays size={15}/>{task.dueDate || "Not set"}</b></div>
        <div><span>Company</span><b>{company?.name || "—"}</b></div>
        <div><span>Contacts</span><b>{contacts.length ? contacts.map(personName).join(", ") : "—"}</b></div>
        <div><span>Products</span><b>{products.length ? products.map(item => item!.name).join(", ") : "—"}</b></div>
      </div>
      <div className="task-detail-notes"><span>Notes</span><p>{task.notes?.trim() || "No notes added."}</p></div>
    </div>
  </div>;
}
