"use client";
import {useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft,Save,CalendarIcon} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {Label} from "@/components/ui/label";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {MultiSelect} from "@/components/ui/multi-select";
import {toast} from "sonner";
import {Check} from "lucide-react";
import {Calendar} from "@/components/ui/calendar";
import * as Popover from "@radix-ui/react-popover";
import {currencyOptions} from "@/lib/currencies";
type AnyDB={pipelines:any[];companies:any[];contacts:any[];products:any[];users:any[];deals:any[]};
type Deal={id:string;name:string;companyId:string;contactIds:string[];productIds:string[];pipelineId:string;stage:string;currency:string;value:number;closingDate:string;owner:string;source:string;notes:string};
const makeId=()=>Math.random().toString(36).slice(2,10);
const parseDateValue=(value:string)=>{if(!value)return undefined;const [y,m,d]=value.split("-").map(Number);if(!y||!m||!d)return undefined;const date=new Date(y,m-1,d);return date.getFullYear()===y&&date.getMonth()===m-1&&date.getDate()===d?date:undefined;};
const formatDateValue=(date:Date,style:"display"|"iso"="display")=>style==="iso"?`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`:date.toLocaleDateString("en-IN",{weekday:"long",year:"numeric",month:"long",day:"numeric"});

export default function NewDealPage({db,onCreateDeal,initialPipelineSlug,initialStage}:{db?:AnyDB;onCreateDeal?:(deal:Deal)=>Promise<string>;initialPipelineSlug?:string;initialStage?:string}){
 const router=useRouter();
 const pipeline=useMemo(()=>db?.pipelines?.find(p=>p.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")===initialPipelineSlug)||db?.pipelines?.[0],[db,initialPipelineSlug]);
 const [pipelineId,setPipelineId]=useState("");const selectedPipeline=db?.pipelines?.find(p=>p.id===(pipelineId||pipeline?.id))||pipeline;
 const [form,setForm]=useState<any>({name:"",companyId:"",contactIds:[],productIds:[],stage:initialStage||"",currency:"INR",value:"",closingDate:"",owner:"",source:"",notes:""});
 const [busy,setBusy]=useState(false);const [currencyOpen,setCurrencyOpen]=useState(false);const [currencyQuery,setCurrencyQuery]=useState("");const update=(key:string,value:any)=>setForm((old:any)=>({...old,[key]:value}));
 const stages=selectedPipeline?.stages||["New","Contacted","Qualified","Proposal","Negotiation","Won","Lost"];const stage=stages.includes(form.stage)?form.stage:stages[0]||"New";
 const pipelineSlug=(name:string)=>(name||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const cancel=()=>router.push("/pipelines?pipeline="+encodeURIComponent(pipelineSlug(selectedPipeline?.name||"")));
 const save=async()=>{if(!db||!onCreateDeal){toast.error("CRM data is still loading. Please try again.");return}if(!form.name.trim()){toast.error("Please enter a deal name.");return}if(!selectedPipeline){toast.error("Please select a pipeline.");return}setBusy(true);try{const deal:Deal={id:makeId(),name:form.name.trim(),companyId:form.companyId,contactIds:form.contactIds||[],productIds:form.productIds||[],pipelineId:selectedPipeline.id,stage,currency:form.currency||"INR",value:Number(form.value)||0,closingDate:form.closingDate||"",owner:form.owner||"",source:form.source||"",notes:form.notes||""};await onCreateDeal(deal);toast.success("Deal created successfully.");router.push("/pipelines?pipeline="+encodeURIComponent(pipelineSlug(selectedPipeline.name))+"&highlight="+encodeURIComponent(deal.id));}catch(error:any){toast.error("Could not create deal: "+(error?.message||"Please try again."));}finally{setBusy(false)}};
 return <div className="new-deal-page"><div className="new-deal-breadcrumb"><span>Pipeline</span><span>›</span><b>New deal</b></div><div className="new-deal-heading"><div><div className="eyebrow">SALES WORKSPACE</div><h1>Create deal</h1><p>Add a new opportunity to your sales pipeline.</p></div><Button className="outline" onClick={cancel}><ArrowLeft size={15}/> Back to pipeline</Button></div><div className="new-deal-sections">
 <section className="new-deal-card"><div className="new-deal-section-head"><div><h2>Opportunity details</h2><p>Name the deal and choose where it belongs.</p></div></div><div className="new-deal-grid">
  <Label className="new-deal-wide">Deal name<Input autoFocus value={form.name} onChange={e=>update("name",e.target.value)} placeholder="Enter deal name"/></Label>
  <Label>Pipeline<Select value={selectedPipeline?.id||""} onValueChange={value=>{setPipelineId(value);const p=db!.pipelines.find((item:any)=>item.id===value);if(p?.stages?.length&&!p.stages.includes(form.stage))update("stage",p.stages[0]);}}><SelectTrigger><SelectValue placeholder="Select pipeline"/></SelectTrigger><SelectContent className="new-deal-select-content">{db?.pipelines.map((p:any)=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></Label>
  <Label>Stage<Select value={stage} onValueChange={value=>update("stage",value)}><SelectTrigger className="deal-stage-select-trigger"><SelectValue/></SelectTrigger><SelectContent className="new-deal-select-content">{stages.map((s:string)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></Label>
 </div></section>
 <section className="new-deal-card"><div className="new-deal-section-head"><div><h2>Account & contacts</h2><p>Link the opportunity to a company and its people.</p></div></div><div className="new-deal-grid">
  <Label className="new-deal-wide">Company<Select value={form.companyId||"none"} onValueChange={value=>{update("companyId",value==="none"?"":value);update("contactIds",[]);}}><SelectTrigger><SelectValue placeholder="Select company"/></SelectTrigger><SelectContent className="new-deal-select-content"><SelectItem value="none">No company</SelectItem>{db?.companies.map((c:any)=><SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></Label>
  <Label className="new-deal-wide">Contacts<MultiSelect value={form.contactIds||[]} onChange={value=>update("contactIds",value)} options={(db?.contacts||[]).filter((c:any)=>!form.companyId||c.companyId===form.companyId).map((c:any)=>({id:c.id,label:[c.firstName,c.lastName].filter(Boolean).join(" ")}))} placeholder="Search and select contacts" searchable searchPlaceholder="Search contacts..."/></Label>
 </div></section>
 <section className="new-deal-card"><div className="new-deal-section-head"><div><h2>Products & commercial details</h2><p>Add products, deal value and expected close date.</p></div></div><div className="new-deal-grid">
  <Label className="new-deal-wide">Products<MultiSelect value={form.productIds||[]} onChange={value=>update("productIds",value)} options={(db?.products||[]).map((p:any)=>({id:p.id,label:p.name}))} placeholder="Search and select products" searchable searchPlaceholder="Search products..."/></Label>
  <div className="new-deal-value-row"><Label>Deal currency<div className="deal-search-choice currency-search-choice"><Input value={currencyOpen?currencyQuery:(currencyOptions.find(item=>item.code===(form.currency||"INR"))?.label||"")} placeholder="Search currencies..." onFocus={()=>{setCurrencyOpen(true);setCurrencyQuery("");}} onChange={event=>{setCurrencyQuery(event.target.value);setCurrencyOpen(true);}} onBlur={()=>window.setTimeout(()=>setCurrencyOpen(false),140)}/>{currencyOpen&&<div className="deal-search-choice-menu">{currencyOptions.filter(item=>item.label.toLowerCase().includes(currencyQuery.toLowerCase())||item.code.toLowerCase().includes(currencyQuery.toLowerCase())).slice(0,100).map(item=><button className="currency-option" type="button" key={item.code} onMouseDown={event=>event.preventDefault()} onClick={()=>{update("currency",item.code);setCurrencyQuery("");setCurrencyOpen(false);}}><span>{item.label}</span>{form.currency===item.code&&<Check size={14}/>}</button>)}</div>}</div></Label><Label>Deal value<Input type="text" inputMode="decimal" value={form.value} onChange={e=>update("value",e.target.value.replace(/[^0-9.]/g,"").replace(/(\\..*)\\./g,"$1"))} placeholder="0.00"/></Label></div>
  <Label className="new-deal-wide">Closing date<Popover.Root><Popover.Trigger asChild><Button type="button" variant="outline" data-empty={!form.closingDate} className="new-deal-date-trigger"><CalendarIcon size={16}/>{form.closingDate&&parseDateValue(form.closingDate)?formatDateValue(parseDateValue(form.closingDate)!):<span>Pick a date</span>}</Button></Popover.Trigger><Popover.Portal><Popover.Content align="start" sideOffset={4} className="new-deal-calendar-popover"><Calendar mode="single" selected={form.closingDate&&parseDateValue(form.closingDate)} onSelect={date=>update("closingDate",date?formatDateValue(date,"iso"):"")}/></Popover.Content></Popover.Portal></Popover.Root></Label>
 </div></section>
 <section className="new-deal-card"><div className="new-deal-section-head"><div><h2>Ownership & notes</h2><p>Set responsibility and add useful context.</p></div></div><div className="new-deal-grid">
  <Label>Owner<Select value={form.owner||"none"} onValueChange={value=>update("owner",value==="none"?"":value)}><SelectTrigger><SelectValue placeholder="Select owner"/></SelectTrigger><SelectContent className="new-deal-select-content"><SelectItem value="none">Unassigned</SelectItem>{db?.users.map((u:any)=><SelectItem key={u.id} value={u.id}>{u.fullName}</SelectItem>)}</SelectContent></Select></Label>
  <Label>Lead source<Input value={form.source} onChange={e=>update("source",e.target.value)} placeholder="Lead source"/></Label>
  <Label className="new-deal-wide">Notes<Textarea rows={3} value={form.notes} onChange={e=>update("notes",e.target.value)} placeholder="Add notes about this deal..."/></Label>
 </div></section>
 </div><div className="new-deal-actions"><Button className="outline" disabled={busy} onClick={cancel}>Cancel</Button><Button className="primary" disabled={busy} onClick={save}><Save size={15}/>{busy?"Saving...":"Save deal"}</Button></div></div>;
}
