// XLSX export is generated natively in the browser; this module intentionally has no ExcelJS dependency.
type SalesControlDB = {
  pipelines: Array<{ id: string; name: string }>;
  deals: Array<{ id: string; name: string; companyId: string; pipelineId: string; productIds?: string[]; value: number; currency?: string; stage: string; notes?: string }>;
  companies: Array<{ id: string; name: string; city?: string }>;
  products: Array<{ id: string; name: string; description?: string }>;
  dealNotes?: Array<{ id: string; dealId: string; text?: string; at: string }>;
  users?: Array<{ fullName?: string; company?: string }>;
  brand?: string;
  accent?: string;
};

type Cell = { value?: string | number; formula?: string; style?: number; type?: "string" | "number" };
const xml = (value: unknown) => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const safeText = (value: unknown) => String(value ?? "").trim();
const colName = (n:number) => { let s=""; while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);} return s; };
const cellXml = (ref:string, cell:Cell) => {
  const style = cell.style == null ? "" : ' s="'+cell.style+'"';
  if (cell.formula) return '<c r="'+ref+'"'+style+'><f>'+xml(cell.formula)+'</f><v>0</v></c>';
  if (typeof cell.value === "number") return '<c r="'+ref+'"'+style+'><v>'+cell.value+'</v></c>';
  if (cell.value === undefined || cell.value === null || cell.value === "") return '<c r="'+ref+'"'+style+'/>';
  return '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+xml(cell.value)+'</t></is></c>';
};

const crcTable = (() => { const t:number[]=[]; for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
const crc32 = (bytes:Uint8Array) => { let c=0xffffffff; for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0; };
const zipStore = (files:Array<{name:string;content:string}>) => {
  const enc=new TextEncoder(); const chunks:Uint8Array[]=[]; const central:Uint8Array[]=[]; let offset=0;
  const u16=(v:number)=>new Uint8Array([v&255,(v>>>8)&255]);
  const u32=(v:number)=>new Uint8Array([v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]);
  const join=(parts:Uint8Array[])=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
  for(const file of files){
    const name=enc.encode(file.name), data=enc.encode(file.content), crc=crc32(data);
    const local=join([u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data]);
    chunks.push(local);
    const dir=join([u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]);
    central.push(dir);offset+=local.length;
  }
  const cd=join(central), end=join([u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cd.length),u32(offset),u16(0)]);
  const all=[...chunks,cd,end]; const size=all.reduce((n,p)=>n+p.length,0); const output=new Uint8Array(size); let cursor=0; for(const part of all){output.set(part,cursor);cursor+=part.length;}
  return new Blob([output.buffer as ArrayBuffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
};

export async function exportSalesControlChart(db: SalesControlDB, selectedPipelineIds: string[]) {
  const pipelineIds=new Set(selectedPipelineIds);
  const deals=(db.deals||[]).filter(d=>pipelineIds.has(d.pipelineId));
  if(!pipelineIds.size) throw new Error("Select at least one pipeline.");
  if(!deals.length) throw new Error("There are no deals in the selected pipelines.");
  const now=new Date(), accent=/^#[0-9a-f]{6}$/i.test(db.accent||"")?(db.accent as string).slice(1).toUpperCase():"16A36A";
  const rgb=accent.match(/[0-9A-F]{2}/g)!.map(x=>parseInt(x,16));
  const textColor=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255>0.62?"FF171717":"FFFFFFFF";
  const dateText=[String(now.getDate()).padStart(2,"0"),String(now.getMonth()+1).padStart(2,"0"),String(now.getFullYear()).slice(-2)].join(".");
  const week=Math.ceil((((new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime()-new Date(now.getFullYear(),0,1).getTime())/86400000)+new Date(now.getFullYear(),0,1).getDay()+1)/7);
  const owner=safeText(db.users?.[0]?.fullName)||"CRM-X", branch=safeText(db.users?.[0]?.company)||"CRM-X Sales Workspace";
  const companyById=new Map((db.companies||[]).map(c=>[c.id,c]));
  const productById=new Map((db.products||[]).map(p=>[p.id,p]));
  const notesByDeal=new Map<string,Array<{text?:string;at:string}>>();
  (db.dealNotes||[]).forEach(n=>{const a=notesByDeal.get(n.dealId)||[];a.push(n);notesByDeal.set(n.dealId,a);});
  notesByDeal.forEach(a=>a.sort((x,y)=>y.at.localeCompare(x.at)));
  const cols=[8,36.29,25.14,43.71,9.14,9.14,17.43,20.14,29.29,18.57,41.57];
  const headers=["Sr.","Customer Name","Brand","Machine Model","Type","Qty","Unit prices","Total","Total INR","Confirm %","Remarks"];
  const currencyCodes=[...new Set(deals.map(d=>(d.currency||"INR").toUpperCase()))].filter(c=>c!=="INR");
  const currencyStyleIds=new Map<string,number>();
  const currencyFormats=currencyCodes.map((code,index)=>{
    let symbol=code;
    try{symbol=new Intl.NumberFormat("en-IN",{style:"currency",currency:code,currencyDisplay:"symbol"}).formatToParts(1).find(p=>p.type==="currency")?.value||code;}catch{}
    const escaped=symbol.replace(/"/g,'""');
    currencyStyleIds.set(code,5+index);
    return '<numFmt numFmtId="'+(164+index)+'" formatCode=\'"'+xml('"'+escaped+'" #,##0.00;[Red]-"'+escaped+'" #,##0.00')+'\'/>';
  });
  const inrStyleId=5+currencyCodes.length;
  const inrNumFmtId=164+currencyCodes.length;
  currencyFormats.push('<numFmt numFmtId="'+inrNumFmtId+'" formatCode=\'"₹" #,##0.00;[Red]-"₹" #,##0.00\'/>');
  const rows:Cell[][]=[];
  rows.push([{value:"Dated",style:1},{value:dateText,style:1},...Array.from({length:6},()=>({} as Cell)),{value:"",style:1}]);
  rows.push([{value:"KW",style:1},{value:week,style:1},...Array.from({length:8},()=>({} as Cell))]);
  rows.push([{value:"Branch",style:1},{value:branch,style:1},...Array.from({length:9},()=>({} as Cell))]);
  rows.push([{value:"SALES CONTROLLING CHART "+now.getFullYear()+" - "+owner,style:2},...Array.from({length:9},()=>({style:2} as Cell)),{style:2}]);
  rows.push(headers.map(h=>({value:h,style:3})));
  deals.forEach((deal,i)=>{
    const rn=i+6, company=companyById.get(deal.companyId);
    const linked=(deal.productIds||[]).map(id=>productById.get(id)).filter(Boolean) as Array<{name:string;description?:string}>;
    const currency=(deal.currency||"INR").toUpperCase();
    const productNames=linked.map(p=>safeText(p.name)).filter(Boolean);
    const descriptions=linked.map(p=>safeText(p.description)).filter(Boolean);
    const latest=notesByDeal.get(deal.id)?.find(n=>safeText(n.text))?.text;
    const fx=currency==="INR"?"H"+rn:'IFERROR(H'+rn+'*GOOGLEFINANCE("CURRENCY:'+currency+'INR"),IFERROR(H'+rn+'*INDEX(_xlfn.STOCKHISTORY("'+currency+'INR=X",TODAY()-7,TODAY(),0,0,1),1,1),0))';
    rows.push([
      {value:i+1,style:4},{value:[safeText(company?.name)||"—",safeText(company?.city)].filter(Boolean).join("\n"),style:4},
      {value:productNames.length?productNames.join("\n"):safeText(deal.name),style:4},{value:descriptions.join("\n"),style:4},
      {value:"",style:4},{value:1,style:4},{value:Number(deal.value||0),style:currency==="INR"?inrStyleId:(currencyStyleIds.get(currency)||inrStyleId)},
      {formula:"F"+rn+"*G"+rn,style:currency==="INR"?inrStyleId:(currencyStyleIds.get(currency)||inrStyleId)},{formula:fx,style:inrStyleId},
      {value:safeText(deal.stage),style:4},{value:safeText(latest)||safeText(deal.notes),style:4}
    ]);
  });
  const totalRow=deals.length+6;
  rows.push([...Array.from({length:7},()=>({} as Cell)),{value:"TOTAL INR",style:6+currencyCodes.length},{formula:"SUM(I6:I"+(totalRow-1)+")",style:7+currencyCodes.length},{},{}]);
  const sheetRows=rows.map((row,i)=>{
    const rowNum=i+1, cells=row.map((c,j)=>cellXml(colName(j+1)+rowNum,c)).join("");
    const height=i===3?25:i===4?25:i>=5?Math.min(72,Math.max(30,30)):undefined;
    return '<row r="'+rowNum+'"'+(height?' ht="'+height+'" customHeight="1"':'')+'>'+cells+'</row>';
  }).join("");
  const colXml=cols.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("");
  const sheetXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="1" workbookViewId="0"/></sheetViews><cols>'+colXml+'</cols><sheetData>'+sheetRows+'</sheetData><mergeCells count="4"><mergeCell ref="B1:H1"/><mergeCell ref="B2:H2"/><mergeCell ref="B3:H3"/><mergeCell ref="A4:J4"/></mergeCells><autoFilter ref="A5:K'+(totalRow-1)+'"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  const baseXfs=[
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFill="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
  ];
  const moneyXfs=[...currencyCodes.map((_,i)=>'<xf numFmtId="'+(164+i)+'" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1"/>'),
    '<xf numFmtId="'+inrNumFmtId+'" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1"/>'];
  const totalXfs=['<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFill="1" applyFont="1" applyBorder="1"/>',
    '<xf numFmtId="'+inrNumFmtId+'" fontId="1" fillId="2" borderId="1" xfId="0" applyFill="1" applyFont="1" applyBorder="1" applyNumberFormat="1"/>'];
  const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="'+currencyFormats.length+'">'+currencyFormats.join("")+'</numFmts><fonts count="3"><font><sz val="10"/><name val="Arial"/><color rgb="FF000000"/></font><font><b/><sz val="10"/><name val="Arial"/><color rgb="'+textColor+'"/></font><font><b/><sz val="13"/><name val="Arial"/><color rgb="'+textColor+'"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF'+accent+'"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB7B7B7"/></left><right style="thin"><color rgb="FFB7B7B7"/></right><top style="thin"><color rgb="FFB7B7B7"/></top><bottom style="thin"><color rgb="FFB7B7B7"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+(baseXfs.length+moneyXfs.length+totalXfs.length)+'">'+baseXfs.join("")+moneyXfs.join("")+totalXfs.join("")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  const workbook='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sales Control Chart" sheetId="1" r:id="rId1"/></sheets><calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>';
  const files=[
    {name:"[Content_Types].xml",content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'},
    {name:"_rels/.rels",content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'},
    {name:"xl/workbook.xml",content:workbook},
    {name:"xl/_rels/workbook.xml.rels",content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name:"xl/worksheets/sheet1.xml",content:sheetXml},
    {name:"xl/styles.xml",content:styles},
    {name:"docProps/core.xml",content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Sales Control Chart</dc:title><dc:creator>'+xml(owner)+'</dc:creator></cp:coreProperties>'},
    {name:"docProps/app.xml",content:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>CRM-X</Application></Properties>'}
  ];
  const blob=zipStore(files);
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;
  link.download="sales-control-chart-"+now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0")+".xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
