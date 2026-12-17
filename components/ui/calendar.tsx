"use client";
import * as React from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {cn} from "@/lib/utils";
type CalendarProps={mode?:"single";selected?:Date;onSelect?:(date:Date|undefined)=>void;className?:string;showOutsideDays?:boolean};
function Calendar({selected,onSelect,className}:CalendarProps){
 const [month,setMonth]=React.useState(()=>selected?new Date(selected.getFullYear(),selected.getMonth(),1):new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const year=month.getFullYear(),monthIndex=month.getMonth();
 const firstDay=new Date(year,monthIndex,1).getDay();
 const daysInMonth=new Date(year,monthIndex+1,0).getDate();
 const previousDays=new Date(year,monthIndex,0).getDate();
 const cells=Array.from({length:Math.ceil((firstDay+daysInMonth)/7)*7},(_,i)=>{const day=i-firstDay+1;return day<1?{date:new Date(year,monthIndex-1,previousDays+day),outside:true}:day>daysInMonth?{date:new Date(year,monthIndex+1,day-daysInMonth),outside:true}:{date:new Date(year,monthIndex,day),outside:false};});
 const sameDay=(a?:Date,b?:Date)=>!!a&&!!b&&a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
 const today=new Date();
 return <div className={cn("rdp-root",className)}><div className="rdp-month"><div className="rdp-month_caption"><button type="button" className="rdp-button_previous" aria-label="Previous month" onClick={()=>setMonth(new Date(year,monthIndex-1,1))}><ChevronLeft size={15}/></button><span>{month.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</span><button type="button" className="rdp-button_next" aria-label="Next month" onClick={()=>setMonth(new Date(year,monthIndex+1,1))}><ChevronRight size={15}/></button></div><div className="rdp-month_grid"><div className="rdp-weekdays">{["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><span className="rdp-weekday" key={d}>{d}</span>)}</div>{Array.from({length:cells.length/7},(_,week)=><div className="rdp-week" key={week}>{cells.slice(week*7,week*7+7).map(({date,outside},i)=><button type="button" key={i} className={cn("rdp-day_button",sameDay(date,selected)&&"rdp-selected",sameDay(date,today)&&"rdp-today",outside&&"rdp-outside")} onClick={()=>{onSelect?.(date);if(outside)setMonth(new Date(date.getFullYear(),date.getMonth(),1));}}>{date.getDate()}</button>)}</div>)}</div></div></div>;
}
export {Calendar};
