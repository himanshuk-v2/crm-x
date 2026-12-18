"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Plus, Save, Pencil, X, ExternalLink, Phone, Mail, Linkedin, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

type ContactRecord = {
  id: string; firstName: string; lastName: string; email: string; phone: string;
  companyId: string; title: string; designation?: string; tags?: string[];
  locationSource?: "manual" | "current"; locationLink?: string; locationCoordinates?: string;
  city?: string; state?: string; address?: string; phoneNumbers?: string[]; whatsapp?: boolean[]; contactType?: string;
  seniorityLevel?: string; socialProfile?: string; description?: string; birthday?: string;
};
const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fullName = (c: ContactRecord) => [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
const contactSlug = (c: ContactRecord, db: any) => {
  const company = db.companies?.find((x: any) => x.id === c.companyId)?.name || "";
  const base = [slugify(fullName(c)), slugify(company)].filter(Boolean).join("-");
  const collisions = (db.contacts || []).filter((x: ContactRecord) => x.id !== c.id && [slugify(fullName(x)), slugify(db.companies?.find((co: any) => co.id === x.companyId)?.name || "")].filter(Boolean).join("-") === base);
  return collisions.length ? base + "-" + slugify(c.id) : base;
};
const emptyForm = () => ({
  fullName: "", firstName: "", lastName: "", designation: "", companyId: "", city: "", state: "", address: "",
  locationSource: "manual" as "manual" | "current", locationLink: "", locationCoordinates: "",
  phoneNumbers: ["", ""] as string[], whatsapp: [false, false] as boolean[],
  email: "", contactType: "", seniorityLevel: "", socialProfile: "", tags: [] as string[],
  description: "", birthday: "",
});
const Section = ({ title, description, children, className = "" }: any) => (
  <section className={"contact-form-section " + className}>
    <div className="contact-section-heading"><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {children}
  </section>
);
const Field = ({ label, children, className = "" }: any) => (
  <div className={"contact-field " + className}><Label>{label}</Label>{children}</div>
);

export default function ContactPage({ db, isNew, onSaveContact }: { db?: any; isNew?: boolean; onSaveContact?: (contact: ContactRecord) => Promise<void> }) {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const contact = useMemo(() => isNew ? null : (db?.contacts || []).find((c: ContactRecord) => contactSlug(c, db) === params?.slug), [db, isNew, params?.slug]);
  const [editing, setEditing] = useState(!!isNew);
  const [saving, setSaving] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const [companyOpen, setCompanyOpen] = useState(false);
  const [companyQuery, setCompanyQuery] = useState("");
  const [form, setForm] = useState<any>(emptyForm());

  useEffect(() => {
    if (isNew || !db || !contact || editing) return;
    const numbers = Array.isArray(contact.phoneNumbers) ? contact.phoneNumbers : [contact.phone || "", ""];
    setForm({
      ...emptyForm(), ...contact,
      fullName: [contact.firstName, contact.lastName].filter(Boolean).join(" "),
      firstName: contact.firstName || "", lastName: contact.lastName || "",
      designation: contact.designation || contact.title || "",
      phoneNumbers: [numbers[0] || contact.phone || "", numbers[1] || ""],
      whatsapp: Array.isArray(contact.whatsapp) ? [!!contact.whatsapp[0], !!contact.whatsapp[1]] : [false, false],
      tags: Array.isArray(contact.tags) ? contact.tags : [],
      locationSource: contact.locationSource || "manual",
    });
  }, [db, contact, isNew, editing]);

  const set = (key: string, value: any) => setForm((current: any) => ({ ...current, [key]: value }));
  const setPhone = (index: number, value: string) => setForm((current: any) => ({ ...current, phoneNumbers: current.phoneNumbers.map((x: string, i: number) => i === index ? value : x) }));
  const setWhatsapp = (index: number, value: boolean) => setForm((current: any) => ({ ...current, whatsapp: current.whatsapp.map((x: boolean, i: number) => i === index ? value : x) }));
  const existingTags = [...new Set([...(db?.contactTags || []), ...(db?.contacts || []).flatMap((c: any) => c.tags || [])])].sort();
  const filteredTags = existingTags.filter((tag: string) => tag.toLowerCase().includes(tagSearch.toLowerCase()));
  const companyOptions = (db?.companies || []).filter((company: any) => company.name.toLowerCase().includes(companyQuery.toLowerCase()));
  const selectedCompany = (db?.companies || []).find((company: any) => company.id === form.companyId);
  const addTag = (tag: string) => { const value = tag.trim(); if (value && !form.tags.includes(value)) set("tags", [...form.tags, value]); setTagSearch(""); };
  const mapHref = form.locationSource === "current" && form.locationCoordinates
    ? "https://www.google.com/maps?q=" + encodeURIComponent(form.locationCoordinates)
    : form.locationLink ? (/^https?:\/\//i.test(form.locationLink) ? form.locationLink : "https://" + form.locationLink) : "";
  const handleLocation = () => {
    if (!navigator.geolocation) { toast.error("Location is not available on this device."); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => { set("locationCoordinates", position.coords.latitude + "," + position.coords.longitude); set("locationSource", "current"); set("locationLink", ""); },
      () => toast.error("Could not get your location. Check location permissions."),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };
  const save = async () => {
    if (!form.fullName.trim() || !form.companyId) { toast.error("Please enter a full name and select a company."); return; }
    const nameParts = form.fullName.trim().split(" ").filter(Boolean);
    const firstName = nameParts.shift() || "";
    const lastName = nameParts.join(" ");
    const firstPhone = (form.phoneNumbers[0] || "").trim();
    const secondPhone = (form.phoneNumbers[1] || "").trim();
    if (secondPhone && !firstPhone) { toast.error("Add the primary number before adding a second number."); return; }
    const record: ContactRecord = {
      ...(contact || {}), id: contact?.id || "p" + Math.random().toString(36).slice(2, 10),
      firstName, lastName,
      email: form.email.trim(), phone: firstPhone, phoneNumbers: [firstPhone, secondPhone],
      whatsapp: form.whatsapp, companyId: form.companyId, title: form.designation.trim(),
      designation: form.designation.trim(), city: form.city.trim(), state: form.state.trim(), address: form.address.trim(),
      locationSource: form.locationSource, locationLink: form.locationSource === "manual" ? form.locationLink.trim() : "",
      locationCoordinates: form.locationSource === "current" ? form.locationCoordinates : "",
      contactType: form.contactType, seniorityLevel: form.seniorityLevel,
      socialProfile: form.socialProfile.trim(), tags: form.tags, description: form.description.trim(), birthday: form.birthday,
    };
    setSaving(true);
    try { if (!onSaveContact) throw new Error("Contact saving is not ready yet."); await onSaveContact(record); toast.success("Contact saved successfully."); setEditing(false); }
    catch (error: any) { toast.error(error?.message || "Could not save contact."); }
    finally { setSaving(false); }
  };
  const phoneAction = async (value: string) => {
    if (!value) return;
    const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (mobile) window.location.href = "tel:" + value.replace(/[^+\d]/g, "");
    else { try { await navigator.clipboard.writeText(value); toast.success("Phone number copied."); } catch { toast.error("Could not copy phone number."); } }
  };
  const back = () => router.push("/contacts");

  if (!isNew && !contact) return <div className="contact-page"><Button variant="ghost" onClick={back}><ArrowLeft size={16}/> Contacts</Button><h1>Contact not found</h1><p className="muted">This contact may have been removed or its URL may have changed.</p></div>;

  return (
    <div className="contact-page">
      <div className="contact-page-top"><Button variant="ghost" onClick={back}><ArrowLeft size={16}/> Contacts</Button><div className="contact-page-actions">
        {!editing && <Button size="default" className="contact-action-button" variant="outline" onClick={() => setEditing(true)}><Pencil size={15}/> Edit Contact</Button>}
        {editing && <><Button size="default" className="contact-action-button" variant="outline" onClick={() => {
          if (isNew) {
            back();
            return;
          }
          setEditing(false);
          setForm({
            ...emptyForm(),
            ...contact,
            fullName: [contact?.firstName, contact?.lastName].filter(Boolean).join(" "),
            designation: contact?.designation || contact?.title || "",
            phoneNumbers: contact?.phoneNumbers || [contact?.phone || "", ""],
            whatsapp: contact?.whatsapp || [false, false],
            tags: contact?.tags || [],
          });
        }}><X size={15}/> Cancel</Button><Button size="default" className="primary contact-action-button" disabled={saving} onClick={save}><Save size={15}/>{saving ? "Saving…" : "Save Contact"}</Button></>}
      </div></div>
      <div className="contact-profile-heading"><div className="contact-profile-avatar">{(form.fullName?.trim().split(" ").filter(Boolean).map((part: string) => part[0]).slice(0, 2).join("") || "?").toUpperCase()}</div><div><div className="eyebrow">CONTACT</div><h1>{isNew ? "Create contact" : fullName(contact!)}</h1><p>{isNew ? "Add a person to your CRM workspace." : db.companies?.find((c: any) => c.id === contact?.companyId)?.name || "No company selected"}</p></div></div>

      <div className="contact-page-grid">
        <Section title="Basic information" description="The person's name, role and company.">
          <div className="contact-fields two"><Field label="Full name *" className="contact-field-wide"><Input disabled={!editing} value={form.fullName} onChange={e => set("fullName", e.target.value)} placeholder="Full name"/></Field><Field label="Designation"><Input disabled={!editing} value={form.designation} onChange={e => set("designation", e.target.value)} placeholder="e.g. Purchase Manager"/></Field><Field label="Company *"><div className="deal-search-choice contact-company-choice"><Input disabled={!editing} value={companyOpen ? companyQuery : (selectedCompany?.name || "")} placeholder="Search and select company" onFocus={() => { if (editing) { setCompanyOpen(true); setCompanyQuery(""); } }} onChange={event => { setCompanyQuery(event.target.value); setCompanyOpen(true); }} onBlur={() => window.setTimeout(() => setCompanyOpen(false), 140)}/>{companyOpen && editing && <div className="deal-search-choice-menu">{companyOptions.length ? companyOptions.map((company: any) => <button type="button" key={company.id} onMouseDown={event => event.preventDefault()} onClick={() => { set("companyId", company.id); setCompanyQuery(""); setCompanyOpen(false); }}><b>{company.name}</b></button>) : <p>No matching companies</p>}</div>}</div></Field></div>
        </Section>
        <Section title="Contact details" description="Phone numbers and email addresses.">
          <div className="contact-fields"><Field label="Mobile number 1 · Primary"><div className="contact-phone-row">{editing ? <Input value={form.phoneNumbers[0]} onChange={e => setPhone(0, e.target.value)} placeholder="+91 98765 43210"/> : form.phoneNumbers[0] ? <><button type="button" className="contact-phone-display" onClick={() => phoneAction(form.phoneNumbers[0])}>{form.phoneNumbers[0]} <Phone size={14}/></button>{form.whatsapp[0] && <a className="contact-whatsapp-link" href={"https://wa.me/" + form.phoneNumbers[0].replace(/[^0-9]/g, "")} target="_blank" rel="noreferrer" aria-label="Open WhatsApp chat"><MessageCircle size={15}/></a>}</> : <span className="contact-empty-value">Not added</span>}</div><div className="contact-toggle-row"><span>WhatsApp</span><Switch disabled={!editing} checked={!!form.whatsapp[0]} onCheckedChange={v => setWhatsapp(0, v)}/></div></Field>
          <Field label="Mobile number 2"><div className="contact-phone-row">{editing ? <Input value={form.phoneNumbers[1]} onChange={e => setPhone(1, e.target.value)} placeholder="Optional second number"/> : form.phoneNumbers[1] ? <><button type="button" className="contact-phone-display" onClick={() => phoneAction(form.phoneNumbers[1])}>{form.phoneNumbers[1]} <Phone size={14}/></button>{form.whatsapp[1] && <a className="contact-whatsapp-link" href={"https://wa.me/" + form.phoneNumbers[1].replace(/[^0-9]/g, "")} target="_blank" rel="noreferrer" aria-label="Open WhatsApp chat"><MessageCircle size={15}/></a>}</> : <span className="contact-empty-value">Not added</span>}</div><div className="contact-toggle-row"><span>WhatsApp</span><Switch disabled={!editing} checked={!!form.whatsapp[1]} onCheckedChange={v => setWhatsapp(1, v)}/></div></Field>
          <Field label="Email address"><div className="contact-phone-row"><Input disabled={!editing} type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="name@company.com"/>{!editing && form.email && <a className="contact-icon-link" href={"mailto:" + form.email}><Mail size={15}/></a>}</div></Field></div>
        </Section>
        <Section title="Address & location" description="Where this contact is based.">
          <div className="contact-fields two">
            <Field label="City"><Input disabled={!editing} value={form.city || ""} onChange={e => set("city", e.target.value)} placeholder="City"/></Field>
            <Field label="State"><Input disabled={!editing} value={form.state || ""} onChange={e => set("state", e.target.value)} placeholder="State"/></Field>
            <Field label="Address" className="contact-field-wide"><Textarea disabled={!editing} rows={2} value={form.address} onChange={e => set("address", e.target.value)} placeholder="Street, city, state, country"/></Field>
          <Field label="Location on map">{editing ? <div className="contact-location-edit">
            <div className="contact-location-options"><Button type="button" variant={form.locationSource === "manual" ? "default" : "outline"} onClick={() => {set("locationSource","manual");set("locationCoordinates","");}}>Add map link</Button><Button type="button" variant={form.locationSource === "current" ? "default" : "outline"} onClick={() => {set("locationSource","current");set("locationLink","");}}>Use current location</Button></div>
            {form.locationSource === "manual" ? <Input value={form.locationLink} onChange={e => set("locationLink",e.target.value)} placeholder="Paste Google Maps link"/> : <div className="contact-current-location"><Button type="button" variant="outline" onClick={handleLocation}><MapPin size={15}/> Pick current location</Button><span>{form.locationCoordinates || "No coordinates selected"}</span></div>}
          </div> : mapHref ? <a className="contact-data-link" href={mapHref} target="_blank" rel="noreferrer"><MapPin size={15}/>{form.locationCoordinates || "Open map location"}<ExternalLink size={13}/></a> : <span className="contact-empty-value">Not added</span>}</Field></div>
        </Section>
        <Section title="Classification" description="Help organise contacts by influence and seniority.">
          <div className="contact-fields two"><Field label="Contact type"><Select disabled={!editing} value={form.contactType || "__none__"} onValueChange={v => set("contactType",v === "__none__" ? "" : v)}><SelectTrigger><SelectValue placeholder="Select type"/></SelectTrigger><SelectContent><SelectItem value="__none__">Select type</SelectItem><SelectItem value="Decision Maker">Decision Maker</SelectItem><SelectItem value="Influencer">Influencer</SelectItem></SelectContent></Select></Field><Field label="Seniority level"><Select disabled={!editing} value={form.seniorityLevel || "__none__"} onValueChange={v => set("seniorityLevel",v === "__none__" ? "" : v)}><SelectTrigger><SelectValue placeholder="Select seniority"/></SelectTrigger><SelectContent><SelectItem value="__none__">Select seniority</SelectItem>{["Owner","Director","Head","Manager","Executive"].map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></Field></div>
        </Section>
        <Section title="Online profile" description="LinkedIn or another professional profile." className="contact-section-no-divider">
          <Field label="LinkedIn / social profile">{editing ? <Input value={form.socialProfile} onChange={e => set("socialProfile",e.target.value)} placeholder="https://linkedin.com/in/..."/> : form.socialProfile ? <a className="contact-data-link" href={/^https?:\/\//i.test(form.socialProfile) ? form.socialProfile : "https://" + form.socialProfile} target="_blank" rel="noreferrer"><Linkedin size={15}/>{form.socialProfile}<ExternalLink size={13}/></a> : <span className="contact-empty-value">Not added</span>}</Field>
        </Section>
        <Section title="Tags" description="Reusable tags shared across your contacts.">
          {editing ? <><div className="contact-tag-list">{form.tags.map((tag: string) => <button type="button" key={tag} className="contact-tag selected" onClick={() => set("tags",form.tags.filter((x: string) => x !== tag))}>{tag} <X size={12}/></button>)}</div><Input value={tagSearch} onChange={e => setTagSearch(e.target.value)} onKeyDown={e => {if(e.key === "Enter"){e.preventDefault();addTag(tagSearch);}}} placeholder="Search or create a tag…"/><div className="contact-tag-list contact-tag-suggestions">{filteredTags.filter((x: string) => !form.tags.includes(x)).map((tag: string) => <button type="button" key={tag} className="contact-tag" onClick={() => addTag(tag)}>{tag}</button>)}{tagSearch.trim() && !existingTags.some((x: string) => x.toLowerCase() === tagSearch.trim().toLowerCase()) && <button type="button" className="contact-tag contact-tag-create" onClick={() => addTag(tagSearch)}><Plus size={12}/> Create “{tagSearch.trim()}”</button>}</div></> : <div className="contact-tag-list">{form.tags.length ? form.tags.map((tag: string) => <span className="contact-tag selected" key={tag}>{tag}</span>) : <span className="contact-empty-value">No tags</span>}</div>}
        </Section>
        <Section title="Additional information" description="A few more details to help maintain the relationship.">
          <div className="contact-fields two"><Field label="Birthday"><Input disabled={!editing} type="date" value={form.birthday || ""} onChange={e => set("birthday",e.target.value)}/></Field><Field label="Description" className="contact-field-wide"><Textarea disabled={!editing} rows={3} value={form.description} onChange={e => set("description",e.target.value)} placeholder="Add useful context about this contact…"/></Field></div>
        </Section>
      </div>
    </div>
  );
}
