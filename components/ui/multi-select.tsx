"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import {Check,ChevronsUpDown} from "lucide-react";
import {cn} from "@/lib/utils";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
type Option={id:string;label:string};
export function MultiSelect({value,onChange,options,placeholder="Select options",searchable=false,searchPlaceholder="Search options..."}:{value:string[];onChange:(v:string[])=>void;options:Option[];placeholder?:string;searchable?:boolean;searchPlaceholder?:string}){
 const [open,setOpen]=React.useState(false);
 const [query,setQuery]=React.useState("");
 const filtered=options.filter(o=>o.label.toLowerCase().includes(query.toLowerCase()));
 const selected=options.filter(o=>value.includes(o.id));
 return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(!next)setQuery("");}}>
  <Popover.Trigger asChild><Button type="button" variant="outline" className="flex min-h-9 w-full items-center justify-between rounded-none border border-input bg-background px-3 py-2 text-left text-sm font-normal shadow-sm hover:bg-accent/40"><span className={selected.length?"text-foreground":"text-muted-foreground"}>{selected.length?selected.map(x=>x.label).join(", "):placeholder}</span><ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50"/></Button></Popover.Trigger>
  <Popover.Portal><Popover.Content align="start" sideOffset={4} className="z-[70] w-[var(--radix-popover-trigger-width)] rounded-none border bg-popover p-1 text-popover-foreground shadow-md">
   {searchable&&<div className="p-1"><Input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder={searchPlaceholder}/></div>}
   <div className="max-h-60 overflow-auto">{filtered.map(o=><Button type="button" key={o.id} variant="ghost" onClick={()=>onChange(value.includes(o.id)?value.filter(x=>x!==o.id):[...value,o.id])} className="flex w-full items-center gap-2 rounded-none px-2 py-2 text-left text-sm font-normal hover:bg-accent"><span className={cn("flex size-4 items-center justify-center rounded-sm border",value.includes(o.id)?"border-primary bg-primary text-primary-foreground":"border-input")} >{value.includes(o.id)&&<Check className="size-3"/>}</span>{o.label}</Button>)}</div>
   {filtered.length===0&&<p className="px-2 py-3 text-xs text-muted-foreground">No matching records</p>}
  </Popover.Content></Popover.Portal>
 </Popover.Root>;
}
