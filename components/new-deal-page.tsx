"use client";
import {useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft,Save} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {Label} from "@/components/ui/label";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {MultiSelect} from "@/components/ui/multi-select";
import {toast} from "sonner";
type AnyDB={pipelines:any[];companies:any[];contacts:any[];products:any[];users:any[];deals:any[]};
type Deal={id:string;name:string;companyId:string;contactIds:string[];productIds:string[];pipelineId:string;stage:string;value:number;closingDate:string;owner:string;source:string;notes:string};
const makeId=()=>Math.random().toString(36).slice(2,10);
export default function NewDealPage({db,onCreateDeal,initialPipelineSlug,initialStage}:{db?:AnyDB;onCreateDeal?:(deal:Deal)=>Promise<string>;initialPipelineSlug?:string;initialStage?:string}){
 const router=useRouter();
 const pipeline=useMemo(()=>db?.pipelines?.find(p=>p.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")===initialPipelineSlug)||db?.pipelines?.[0],[db,initialPipelineSlug]);
 const [pipelineId,setPipelineId]=useState("");const selectedPipeline=db?.pipelines?.find(p=>p.id===(pipelineId||pipeline?.id))||pipeline;
 const [form,setForm]=useState<any>({name:"",companyId:"",contactIds:[],productIds:[],stage:initialStage||"",value:"",closingDate:"",owner:"",source:"",notes:""});
 const [busy,setBusy]=useState(false);const update=(key:string,value:any)=>setForm((old:any)=>({...old,[key]:value}));
 const stages=selectedPipeline?.stages||["New","Contacted","Qualified","Proposal","Negotiation","Won","Lost"];const stage=stages.includes(form.stage)?form.stage:stages[0]||"New";
 const pipelineSlug=(name:string)=>(name||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const cancel=()=>router.push("/pipelines?pipeline="+encodeURIComponent(pipelineSlug(selectedPipeline?.name||"")));
 const save=async()=>{if(!db||!onCreateDeal){toast.error("CRM data is still loading. Please try again.");return}if(!form.name.trim()){toast.error("Please enter a deal name.");return}if(!selectedPipeline){toast.error("Please select a pipeline.");return}setBusy(true);try{const deal:Deal={id:makeId(),name:form.name.trim(),companyId:form.companyId,contactIds:form.contactIds||[],productIds:form.productIds||[],pipelineId:selectedPipeline.id,stage,value:Number(form.value)||0,closingDate:form.closingDate||"",owner:form.owner||"",source:form.source||"",notes:form.notes||""};await onCreateDeal(deal);toast.success("Deal created successfully.");router.push("/pipelines?pipeline="+encodeURIComponent(pipelineSlug(selectedPipeline.name))+"&highlight="+encodeURIComponent(deal.id));}catch(error:any){toast.error("Could not create deal: "+(error?.message||"Please try again."));}finally{setBusy(false)}};
 return <div className="new-deal-page"><div className="new-deal-breadcrumb"><span>Pipeline</span><span>›</span><b>New deal</b></div><div className="new-deal-heading"><div><div className="eyebrow">SALES WORKSPACE</div><h1>Create deal</h1><p>Add a new opportunity to your sales pipeline.</p></div><Button className="outline" onClick={cancel}><ArrowLeft size={15}/> Back to pipeline</Button></div><section className="new-deal-card"><div className="deal-section-heading"><div><h2>Deal information</h2><p>Enter the core details and sales ownership.</p></div></div><div className="new-deal-grid">
 <Label className="new-deal-wide">Deal name<Input autoFocus value={form.name} onChange={e=>update("name",e.target.value)} placeholder="Enter deal name"/></Label>
 <Label>Pipeline<Select value={selectedPipeline?.id||""} onValueChange={value=>{setPipelineId(value);const p=db!.pipelines.find((item:any)=>item.id===value);if(p?.stages?.length&&!p.stages.includes(form.stage))update("stage",p.stages[0]);}}><SelectTrigger><SelectValue placeholder="Select pipeline"/></SelectTrigger><SelectContent>{db?.pipelines.map((p:any)=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></Label>
 <Label>Stage<Select value={stage} onValueChange={value=>update("stage",value)}><SelectTrigger className="deal-stage-select-trigger"><SelectValue/></SelectTrigger><SelectContent>{stages.map((s:string)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></Label>
 <Label className="new-deal-wide">Company<Select value={form.companyId||"none"} onValueChange={value=>{update("companyId",value==="none"?"":value);update("contactIds",[]);}}><SelectTrigger><SelectValue placeholder="Select company"/></SelectTrigger><SelectContent><SelectItem value="none">No company</SelectItem>{db?.companies.map((c:any)=><SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></Label>
 <Label className="new-deal-wide">Contacts<MultiSelect value={form.contactIds||[]} onChange={value=>update("contactIds",value)} options={(db?.contacts||[]).filter((c:any)=>!form.companyId||c.companyId===form.companyId).map((c:any)=>({id:c.id,label:[c.firstName,c.lastName].filter(Boolean).join(" ")}))} placeholder="Search and select contacts" searchable searchPlaceholder="Search contacts..."/></Label>
 <Label className="new-deal-wide">Products<MultiSelect value={form.productIds||[]} onChange={value=>update("productIds",value)} options={(db?.products||[]).map((p:any)=>({id:p.id,label:p.name}))} placeholder="Search and select products" searchable searchPlaceholder="Search products..."/></Label>
 <Label>Deal value (₹)<Input type="number" min="0" value={form.value} onChange={e=>update("value",e.target.value)} placeholder="0"/></Label><Label>Closing date<Input type="date" value={form.closingDate} onChange={e=>update("closingDate",e.target.value)}/></Label>
 <Label>Owner<Select value={form.owner||"none"} onValueChange={value=>update("owner",value==="none"?"":value)}><SelectTrigger><SelectValue placeholder="Select owner"/></SelectTrigger><SelectContent><SelectItem value="none">Unassigned</SelectItem>{db?.users.map((u:any)=><SelectItem key={u.id} value={u.id}>{u.fullName}</SelectItem>)}</SelectContent></Select></Label>
 <Label>Lead source<Input value={form.source} onChange={e=>update("source",e.target.value)} placeholder="Lead source"/></Label><Label className="new-deal-wide">Notes<Textarea rows={3} value={form.notes} onChange={e=>update("notes",e.target.value)} placeholder="Add notes about this deal..."/></Label>
 </div><div className="new-deal-actions"><Button className="outline" disabled={busy} onClick={cancel}>Cancel</Button><Button className="primary" disabled={busy} onClick={save}><Save size={15}/>{busy?"Saving...":"Save deal"}</Button></div></section></div>;
}
