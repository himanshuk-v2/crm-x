"use client";

import React, {useEffect, useMemo, useRef, useState} from "react";
import {DragDropProvider, useDroppable} from "@dnd-kit/react";
import {useSortable} from "@dnd-kit/react/sortable";
import {move} from "@dnd-kit/helpers";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";

type Stage = string;
type Deal = {
  id:string;name:string;companyId:string;contactIds:string[];pipelineId:string;stage:Stage;
  value:number;closingDate:string;
};
type Items = Record<string,string[]>;

type Props = {
  stages:Stage[];
  deals:Deal[];
  companyName:(id:string)=>string;
  contactInitials:(id:string)=>{label:string;initials:string}|null;
  money:(value:number)=>string;
  onOpenDeal:(id:string)=>void;
  onEditDeal:(deal:Deal)=>void;
  onAddDeal:(stage:Stage)=>void;
  onCommit:(items:Items)=>void;
};

function SortableDealCard({deal,index,companyName,contactInitials,money,onOpenDeal,onEditDeal}:{deal:Deal;index:number;companyName:(id:string)=>string;contactInitials:(id:string)=>{label:string;initials:string}|null;money:(value:number)=>string;onOpenDeal:(id:string)=>void;onEditDeal:(deal:Deal)=>void}) {
  const {ref,isDragging,isDropTarget}=useSortable({
    id:deal.id,index,type:"deal",accept:"deal",group:deal.stage,
    data:{stage:deal.stage},
    transition:{duration:220,easing:"cubic-bezier(.2,.8,.2,1)",idle:true}
  });
  return <div ref={ref} className={"kanban-sortable-item"+(isDragging?" is-dragging":"")+(isDropTarget?" is-drop-target":"")}>
    <Card className="deal-card" onClick={()=>onOpenDeal(deal.id)}>
      <div className="deal-card-top"><span className="deal-id">#{deal.id.toUpperCase()}</span><Button onClick={e=>{e.stopPropagation();onEditDeal(deal)}}>···</Button></div>
      <b>{deal.name}</b>
      <span className="company-name">{companyName(deal.companyId)||"No company"}</span>
      <div className="deal-card-foot"><b>{money(deal.value)}</b><span>{deal.closingDate||"No close date"}</span></div>
      <div className="deal-contacts">{deal.contactIds.map(id=>contactInitials(id)).filter((item):item is {label:string;initials:string}=>!!item).map((item,i)=><span title={item.label} key={deal.id+"-"+i}>{item.initials}</span>)}</div>
    </Card>
  </div>;
}

function StageColumn({stage,items,deals,companyName,contactInitials,money,onOpenDeal,onEditDeal,onAddDeal}:{stage:Stage;items:string[];deals:Map<string,Deal>;companyName:(id:string)=>string;contactInitials:(id:string)=>{label:string;initials:string}|null;money:(value:number)=>string;onOpenDeal:(id:string)=>void;onEditDeal:(deal:Deal)=>void;onAddDeal:(stage:Stage)=>void}) {
  const {ref,isDropTarget}=useDroppable({id:stage,type:"column",accept:"deal",data:{stage},collisionPriority:0});
  const stageDeals=items.map(id=>deals.get(id)).filter((deal):deal is Deal=>!!deal);
  return <section ref={ref} className={"stage-col"+(isDropTarget?" stage-col-drop-target":"")}>
    <div className="stage-head"><span className={"stage-dot "+stage.toLowerCase()}/><b>{stage}</b><span className="count">{stageDeals.length}</span><Button onClick={()=>onAddDeal(stage)}>＋</Button></div>
    <div className="stage-value">{money(stageDeals.reduce((sum,deal)=>sum+deal.value,0))}</div>
    <div className="stage-deals">
      {stageDeals.map((deal,index)=><SortableDealCard key={deal.id} deal={deal} index={index} companyName={companyName} contactInitials={contactInitials} money={money} onOpenDeal={onOpenDeal} onEditDeal={onEditDeal}/>)}
    </div>
    <Button className="add-stage-deal" onClick={()=>onAddDeal(stage)}>＋ Add deal</Button>
  </section>;
}

export function PipelineKanban({stages,deals,companyName,contactInitials,money,onOpenDeal,onEditDeal,onAddDeal,onCommit}:Props) {
  const initialItems=useMemo(()=>Object.fromEntries(stages.map(stage=>[stage,deals.filter(deal=>deal.stage===stage).map(deal=>deal.id)])) as Items,[stages,deals]);
  const [items,setItems]=useState<Items>(initialItems);
  const itemsRef=useRef<Items>(initialItems);
  const previousItems=useRef<Items>(initialItems);
  const dragging=useRef(false);
  const dealMap=useMemo(()=>new Map(deals.map(deal=>[deal.id,deal])),[deals]);

  useEffect(()=>{
    if(dragging.current)return;
    setItems(initialItems);
    itemsRef.current=initialItems;
  },[initialItems]);

  const updateItems=(updater:(current:Items)=>Items)=>{
    setItems(current=>{const next=updater(current);itemsRef.current=next;return next;});
  };

  return <DragDropProvider
    onDragStart={()=>{previousItems.current=itemsRef.current;dragging.current=true;}}
    onDragOver={event=>{updateItems(current=>move(current,event) as Items);}}
    onDragEnd={event=>{
      dragging.current=false;
      if(event.canceled||!event.operation.target){
        setItems(previousItems.current);
        itemsRef.current=previousItems.current;
        return;
      }
      const finalItems=itemsRef.current;
      onCommit(finalItems);
    }}
  >
    <div className="board">{stages.map(stage=><StageColumn key={stage} stage={stage} items={items[stage]||[]} deals={dealMap} companyName={companyName} contactInitials={contactInitials} money={money} onOpenDeal={onOpenDeal} onEditDeal={onEditDeal} onAddDeal={onAddDeal}/>)}</div>
  </DragDropProvider>;
}
