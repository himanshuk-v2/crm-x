"use client";

import React, {useEffect, useMemo, useRef, useState} from "react";
import {DragDropProvider, useDroppable} from "@dnd-kit/react";
import {isSortable, useSortable} from "@dnd-kit/react/sortable";
import {move} from "@dnd-kit/helpers";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";

type Stage = string;
type Deal = {
  id:string;name:string;companyId:string;contactIds:string[];pipelineId:string;stage:Stage;
  value:number;currency?:string;closingDate:string;owner?:string;
};
type Items = Record<string,string[]>;
type StageTotals = Record<string,number|null>;

type Props = {
  stages:Stage[];
  deals:Deal[];
  companyName:(id:string)=>string;
  contactInitials:(id:string)=>{label:string;initials:string}|null;
  money:(value:number,currency?:string)=>string;
  inrRates:Record<string,number>;
  ratesLoading:boolean;
  isExternalOwner:(owner:string)=>boolean;
  onOpenDeal:(id:string)=>void;
  onEditDeal:(deal:Deal)=>void;
  onAddDeal:(stage:Stage)=>void;
  onCommit:(items:Items)=>void;
};

function SortableDealCard({deal,stage,index,companyName,contactInitials,money,isExternalOwner,onOpenDeal,onEditDeal,highlighted}:{deal:Deal;stage:Stage;index:number;companyName:(id:string)=>string;contactInitials:(id:string)=>{label:string;initials:string}|null;money:(value:number,currency?:string)=>string;isExternalOwner:(owner:string)=>boolean;onOpenDeal:(id:string)=>void;onEditDeal:(deal:Deal)=>void;highlighted?:boolean}) {
  const {ref,isDragging,isDropTarget}=useSortable({
    id:deal.id,index,type:"deal",accept:"deal",group:stage,
    data:{stage},
    transition:{duration:220,easing:"cubic-bezier(.2,.8,.2,1)",idle:true}
  });
  return <div ref={ref} className={"kanban-sortable-item"+(isDragging?" is-dragging":"")+(isDropTarget?" is-drop-target":"")}>
    <Card className={"deal-card"+(highlighted?" new-deal-highlight":"")} onClick={()=>onOpenDeal(deal.id)}>
      <div className="deal-card-title-row"><b>{deal.name}</b>{deal.owner&&isExternalOwner(deal.owner)&&<span className="external-deal-marker">External</span>}</div>
      <span className="company-name">{companyName(deal.companyId)||"No company"}</span>
      <div className="deal-card-foot"><b>{money(deal.value,deal.currency||"INR")}</b><span>{deal.closingDate||"No close date"}</span></div>
      <div className="deal-contacts">{deal.contactIds.map(id=>contactInitials(id)).filter((item):item is {label:string;initials:string}=>!!item).map((item,i)=><span title={item.label} key={deal.id+"-"+i}>{item.initials}</span>)}</div>
    </Card>
  </div>;
}

function StageColumn({stage,items,deals,companyName,contactInitials,money,isExternalOwner,onOpenDeal,onEditDeal,onAddDeal,frozenTotal,highlightedDealId,inrRates,ratesLoading}:{stage:Stage;items:string[];deals:Map<string,Deal>;companyName:(id:string)=>string;contactInitials:(id:string)=>{label:string;initials:string}|null;money:(value:number)=>string;isExternalOwner:(owner:string)=>boolean;onOpenDeal:(id:string)=>void;onEditDeal:(deal:Deal)=>void;onAddDeal:(stage:Stage)=>void;frozenTotal:number|null;highlightedDealId:string|null;inrRates:Record<string,number>;ratesLoading:boolean}) {
  const {ref,isDropTarget}=useDroppable({id:stage,type:"column",accept:"deal",data:{stage},collisionPriority:0});
  const stageDeals=items.map(id=>deals.get(id)).filter((deal):deal is Deal=>!!deal);
  const total=frozenTotal!==null?frozenTotal:stageDeals.reduce<number|null>((sum,deal)=>{
    if(sum===null)return null;
    const rate=inrRates[(deal.currency||"INR").toUpperCase()];
    return typeof rate==="number"?sum+(Number(deal.value)||0)*rate:null;
  },0);
  return <section ref={ref} className={"stage-col"+(isDropTarget?" stage-col-drop-target":"")} data-stage={stage.trim().toLowerCase()}>
    <div className="stage-sticky-header">
      <div className="stage-head"><span className={"stage-dot "+stage.toLowerCase()}/><b>{stage}</b><span className="count">{stageDeals.length}</span><Button onClick={()=>onAddDeal(stage)}>＋</Button></div>
      <div className="stage-value">{total===null?(ratesLoading?"Loading rates…":"Rate unavailable"):money(total)}</div>
    </div>
    <div className="stage-deals">
      {stageDeals.map((deal,index)=><SortableDealCard key={deal.id} deal={deal} stage={stage} index={index} companyName={companyName} contactInitials={contactInitials} money={money} isExternalOwner={isExternalOwner} onOpenDeal={onOpenDeal} onEditDeal={onEditDeal} highlighted={deal.id===highlightedDealId}/>)}
    </div>
    <Button className="add-stage-deal" onClick={()=>onAddDeal(stage)}>＋ Add deal</Button>
  </section>;
}

export function PipelineKanban({stages,deals,companyName,contactInitials,money,inrRates,ratesLoading,isExternalOwner,onOpenDeal,onEditDeal,onAddDeal,onCommit}:Props) {
  const [highlightedDealId,setHighlightedDealId]=useState<string|null>(null);
  useEffect(()=>{const id=new URLSearchParams(window.location.search).get("highlight");if(!id)return;setHighlightedDealId(id);const timer=window.setTimeout(()=>setHighlightedDealId(null),10250);return()=>window.clearTimeout(timer)},[]);
  const initialItems=useMemo(()=>Object.fromEntries(stages.map(stage=>[stage,deals.filter(deal=>deal.stage===stage).map(deal=>deal.id)])) as Items,[stages,deals]);
  const [items,setItems]=useState<Items>(initialItems);
  const itemsRef=useRef<Items>(initialItems);
  const previousItems=useRef<Items>(initialItems);
  const dragging=useRef(false);
  const [frozenTotals,setFrozenTotals]=useState<StageTotals|null>(null);
  const dealMap=useMemo(()=>new Map(deals.map(deal=>[deal.id,deal])),[deals]);

  useEffect(()=>{
    if(dragging.current)return;
    setItems(initialItems);
    itemsRef.current=initialItems;
  },[initialItems]);

  return <DragDropProvider
    onDragStart={()=>{
      const snapshot=Object.fromEntries(stages.map(stage=>[stage,[...(itemsRef.current[stage]||[])]])) as Items;
      previousItems.current=snapshot;
      dragging.current=true;
      setFrozenTotals(Object.fromEntries(stages.map(stage=>[stage,(snapshot[stage]||[]).reduce<number|null>((sum,id)=>{
        if(sum===null)return null;
        const deal=dealMap.get(id);
        if(!deal)return sum;
        const rate=inrRates[(deal.currency||"INR").toUpperCase()];
        return typeof rate==="number"?sum+(Number(deal.value)||0)*rate:null;
      },0)])));
    }}
    onDragOver={event=>{
      const next=move(itemsRef.current,event) as Items;
      itemsRef.current=next;
      setItems(next);
    }}
    onDragEnd={event=>{
      dragging.current=false;
      if(event.canceled||!event.operation.target){
        const restored=previousItems.current;
        itemsRef.current=restored;
        setItems(restored);
        setFrozenTotals(null);
        return;
      }

      const next=Object.fromEntries(stages.map(stage=>[stage,[...(itemsRef.current[stage]||[])]])) as Items;
      const source=event.operation.source;
      if(source&&isSortable(source)&&typeof source.id==="string"&&typeof source.group==="string"&&stages.includes(source.group)){
        const id=source.id;
        const destination=source.group;
        const alreadyInDestination=(next[destination]||[]).includes(id);
        if(!alreadyInDestination){
          for(const stage of stages)next[stage]=(next[stage]||[]).filter(itemId=>itemId!==id);
          next[destination]=[...(next[destination]||[]),id];
        }
      }

      const seen=new Set<string>();
      for(const stage of stages){
        next[stage]=(next[stage]||[]).filter(id=>{
          if(!dealMap.has(id)||seen.has(id))return false;
          seen.add(id);
          return true;
        });
      }
      for(const deal of deals){
        if(!seen.has(deal.id)){
          const fallbackStage=stages.includes(deal.stage)?deal.stage:stages[0];
          if(fallbackStage)next[fallbackStage]=[...(next[fallbackStage]||[]),deal.id];
        }
      }

      itemsRef.current=next;
      setItems(next);
      onCommit(next);
      setFrozenTotals(null);
    }}
  >
    <div className="board">{stages.map(stage=><StageColumn key={stage} stage={stage} items={items[stage]||[]} deals={dealMap} companyName={companyName} contactInitials={contactInitials} money={money} isExternalOwner={isExternalOwner} onOpenDeal={onOpenDeal} onEditDeal={onEditDeal} onAddDeal={onAddDeal} frozenTotal={frozenTotals?.[stage]??null} highlightedDealId={highlightedDealId} inrRates={inrRates} ratesLoading={ratesLoading}/>)}</div>
  </DragDropProvider>;
}
