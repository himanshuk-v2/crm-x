"use client";
import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Save, X, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const states = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];
const uid = () => Math.random().toString(36).slice(2,10);
const Section = ({title,description,children}:any) => <section className="contact-form-section"><div className="contact-section-heading"><h2>{title}</h2>{description && <p>{description}</p>}</div>{children}</section>;
const Field = ({label,children,className=""}:any) => <div className={"contact-field "+className}><Label>{label}</Label>{children}</div>;
const empty = () => ({name:"",website:"",phone:"",email:"",industry:"",city:"",state:"",address:"",locationSource:"manual",locationLink:"",locationCoordinates:"",description:"",tags:[] as string[],contactIds:[],production:[] as any[],machines:[] as any[]});

export default function CompanyPage({db,onSaveCompany}:{db?:any;onSaveCompany?:(company:any)=>Promise<void>}) {
 const router=useRouter();
 const [form,setForm]=useState<any>(empty());
 const [saving,setSaving]=useState(false);
 const [tagSearch,setTagSearch]=useState("");
 const [stateSearch,setStateSearch]=useState("");
 const [stateOpen,setStateOpen]=useState(false);
 const [contactSearch,setContactSearch]=useState("");
 const set=(key:string,value:any)=>setForm((v:any)=>({...v,[key]:value}));
 const tags=[...new Set([...(db?.contactTags||[]),...(db?.contacts||[]).flatMap((x:any)=>x.tags||[]),...(db?.companies||[]).flatMap((x:any)=>x.tags||[])])].sort();
 const filteredStates=states.filter(x=>x.toLowerCase().includes(stateSearch.toLowerCase()));
 const contacts=(db?.contacts||[]).filter((x:any)=>[x.firstName,x.lastName,x.email,x.phone].join(" ").toLowerCase().includes(contactSearch.toLowerCase()));
 const addTag=(tag:string)=>{const v=tag.trim();if(v&&!form.tags.some((x:string)=>x.toLowerCase()===v.toLowerCase()))set("tags",[...form.tags,v]);setTagSearch("");};
 const mapHref=form.locationSource==="current"&&form.locationCoordinates?"https://www.google.com/maps?q="+encodeURIComponent(form.locationCoordinates):form.locationLink?(/^https?:\/\//i.test(form.locationLink)?form.locationLink:"https://"+form.locationLink):"";
 const pickLocation=()=>{if(!navigator.geolocation){toast.error("Location is not available on this device.");return;}navigator.geolocation.getCurrentPosition(p=>{set("locationCoordinates",p.coords.latitude+","+p.coords.longitude);set("locationSource","current");set("locationLink","");},()=>toast.error("Could not get your location. Check location permissions."),{enableHighAccuracy:true,timeout:12000});};
 const save=async()=>{
  if(!form.name.trim()){toast.error("Please enter a company name.");return;}
  const invalidProduction=form.production.some((x:any)=>!x.product.trim()||x.quantity===""||Number(x.quantity)<=0);
  const invalidMachines=form.machines.some((x:any)=>!x.name.trim()||x.quantity===""||Number(x.quantity)<=0);
  if(invalidProduction||invalidMachines){toast.error("Complete or remove every blank production and machine entry.");return;}
  const record={...form,id:"c"+uid(),name:form.name.trim(),website:form.website.trim(),phone:form.phone.trim(),email:form.email.trim(),industry:form.industry.trim(),city:form.city.trim(),state:form.state,address:form.address.trim(),locationSource:form.locationSource,locationLink:form.locationSource==="manual"?form.locationLink.trim():"",locationCoordinates:form.locationSource==="current"?form.locationCoordinates:"",description:form.description.trim(),tags:form.tags,contactIds:form.contactIds,production:form.production,machines:form.machines};
  setSaving(true);try{if(!onSaveCompany)throw new Error("Company saving is not ready.");await onSaveCompany(record);toast.success("Company created successfully.");router.push("/companies");}catch(e:any){toast.error(e?.message||"Could not save company.");}finally{setSaving(false);}
 };
 const updateRow=(key:string,index:number,patch:any)=>set(key,form[key].map((x:any,i:number)=>i===index?{...x,...patch}:x));
 return <div className="contact-page">
  <div className="contact-page-top"><Button variant="ghost" onClick={()=>router.push("/companies")}><ArrowLeft size={16}/> Companies</Button><div className="contact-page-actions"><Button className="contact-action-button" variant="outline" onClick={()=>router.push("/companies")}><X size={15}/> Cancel</Button><Button className="primary contact-action-button" disabled={saving} onClick={save}><Save size={15}/>{saving?"Saving…":"Save Company"}</Button></div></div>
  <div className="contact-profile-heading"><div className="contact-profile-avatar">{(form.name.trim()[0]||"C").toUpperCase()}</div><div><div className="eyebrow">COMPANY</div><h1>Create company</h1><p>Add a factory or customer account to your CRM workspace.</p></div></div>
  <div className="contact-page-grid">
   <Section title="Basic information" description="Company identity and primary contact details."><div className="contact-fields two">
    <Field label="Company name *" className="contact-field-wide"><Input value={form.name} onChange={e=>set("name",e.target.value)} placeholder="Company name"/></Field>
    <Field label="Industry"><Input value={form.industry} onChange={e=>set("industry",e.target.value)} placeholder="e.g. Home textiles"/></Field><Field label="Website"><Input value={form.website} onChange={e=>set("website",e.target.value)} placeholder="www.example.com"/></Field>
    <Field label="Phone"><Input value={form.phone} onChange={e=>set("phone",e.target.value)} placeholder="+91…"/></Field><Field label="Email ID"><Input type="email" value={form.email} onChange={e=>set("email",e.target.value)} placeholder="name@company.com"/></Field>
   </div></Section>
   <Section title="Address & location" description="Factory address and map location."><div className="contact-fields two">
    <Field label="City"><Input value={form.city} onChange={e=>set("city",e.target.value)} placeholder="City"/></Field>
    <Field label="State"><div className="company-state-select"><Input value={stateOpen?stateSearch:(form.state||"")} onFocus={()=>{setStateOpen(true);setStateSearch("");}} onChange={e=>{setStateSearch(e.target.value);setStateOpen(true);}} placeholder="Search and select state"/>{stateOpen&&<div className="company-state-menu">{filteredStates.map(x=><button type="button" key={x} onMouseDown={e=>e.preventDefault()} onClick={()=>{set("state",x);setStateSearch("");setStateOpen(false);}}>{x}</button>)}{!filteredStates.length&&<p>No matching state</p>}</div>}</div></Field>
    <Field label="Address" className="contact-field-wide"><Textarea rows={2} value={form.address} onChange={e=>set("address",e.target.value)} placeholder="Street, area, PIN code"/></Field>
    <Field label="Location on map" className="contact-field-wide"><div className="contact-location-edit"><div className="contact-location-options"><Button type="button" variant={form.locationSource==="manual"?"default":"outline"} onClick={()=>{set("locationSource","manual");set("locationCoordinates","");}}>Add map link</Button><Button type="button" variant={form.locationSource==="current"?"default":"outline"} onClick={()=>{set("locationSource","current");set("locationLink","");}}>Use current location</Button></div>{form.locationSource==="manual"?<Input value={form.locationLink} onChange={e=>set("locationLink",e.target.value)} placeholder="Paste Google Maps link"/>:<div className="contact-current-location"><Button type="button" variant="outline" onClick={pickLocation}><MapPin size={15}/> Pick current location</Button><span>{form.locationCoordinates||"No coordinates selected"}</span></div>}{mapHref&&<a className="contact-data-link" href={mapHref} target="_blank" rel="noreferrer">Preview map location</a>}</div></Field>
   </div></Section>
   <Section title="Contacts" description="Associate existing people with this company."><Input value={contactSearch} onChange={e=>setContactSearch(e.target.value)} placeholder="Search contacts…"/><div className="company-contact-picker">{contacts.map((p:any)=><label key={p.id}><input type="checkbox" checked={form.contactIds.includes(p.id)} onChange={e=>set("contactIds",e.target.checked?[...form.contactIds,p.id]:form.contactIds.filter((x:string)=>x!==p.id))}/><span><b>{p.firstName} {p.lastName}</b><small>{p.designation||p.title||"—"} · {p.email}</small></span></label>)}</div></Section>
   <Section title="Tags" description="Tags are shared between Contacts and Companies."><div className="contact-tag-list">{form.tags.map((t:string)=><button type="button" className="contact-tag selected" key={t} onClick={()=>set("tags",form.tags.filter((x:string)=>x!==t))}>{t} ×</button>)}</div><Input value={tagSearch} onChange={e=>setTagSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addTag(tagSearch);}}} placeholder="Search or create a tag…"/><div className="contact-tag-list contact-tag-suggestions">{tags.filter(x=>x.toLowerCase().includes(tagSearch.toLowerCase())&&!form.tags.includes(x)).map(x=><button type="button" className="contact-tag" key={x} onClick={()=>addTag(x)}>{x}</button>)}{tagSearch.trim()&&!tags.some(x=>x.toLowerCase()===tagSearch.trim().toLowerCase())&&<button type="button" className="contact-tag contact-tag-create" onClick={()=>addTag(tagSearch)}><Plus size={12}/> Create “{tagSearch.trim()}”</button>}</div></Section>
   <Section title="Production" description="Products manufactured and production output."><div className="company-record-heading"><span>Production details</span><Button type="button" variant="outline" onClick={()=>set("production",[...form.production,{id:uid(),product:"",quantity:"",period:"day"}])}><Plus size={14}/> Add product</Button></div>{form.production.map((x:any,i:number)=><div className="company-record-row" key={x.id}><Field label="Product"><Input value={x.product} onChange={e=>updateRow("production",i,{product:e.target.value})}/></Field><Field label="Quantity"><Input type="number" min="1" value={x.quantity} onChange={e=>updateRow("production",i,{quantity:e.target.value})}/></Field><Field label="Period"><Select value={x.period} onValueChange={v=>updateRow("production",i,{period:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="day">Per day</SelectItem><SelectItem value="week">Per week</SelectItem><SelectItem value="month">Per month</SelectItem><SelectItem value="year">Per year</SelectItem></SelectContent></Select></Field><Button variant="outline" type="button" onClick={()=>set("production",form.production.filter((_:any,j:number)=>i!==j))}>Remove</Button></div>)}</Section>
   <Section title="Present machines" description="Machines currently available in the factory."><div className="company-record-heading"><span>Machine details</span><Button type="button" variant="outline" onClick={()=>set("machines",[...form.machines,{id:uid(),name:"",quantity:""}])}><Plus size={14}/> Add machine</Button></div>{form.machines.map((x:any,i:number)=><div className="company-record-row machine-row" key={x.id}><Field label="Machine name"><Input value={x.name} onChange={e=>updateRow("machines",i,{name:e.target.value})}/></Field><Field label="Quantity"><Input type="number" min="1" value={x.quantity} onChange={e=>updateRow("machines",i,{quantity:e.target.value})}/></Field><Button variant="outline" type="button" onClick={()=>set("machines",form.machines.filter((_:any,j:number)=>i!==j))}>Remove</Button></div>)}</Section>
   <Section title="Additional information" description="Other useful details about this company."><Field label="Description"><Textarea rows={3} value={form.description} onChange={e=>set("description",e.target.value)} placeholder="Add company information…"/></Field></Section>
  </div>
 </div>;
}
