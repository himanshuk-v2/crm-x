import ExcelJS from "exceljs";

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

const currencyNumberFormat = (currency: string) => {
  const code = (currency || "INR").toUpperCase();
  let symbol = code;
  try {
    symbol = new Intl.NumberFormat("en-IN", { style: "currency", currency: code, currencyDisplay: "symbol" })
      .formatToParts(1).find((part) => part.type === "currency")?.value || code;
  } catch {}
  const escaped = symbol.replace(/"/g, '""');
  return '"' + escaped + '" #,##0.00;[Red]-"' + escaped + '" #,##0.00';
};
const safeText = (value: unknown) => String(value ?? "").trim();

export async function exportSalesControlChart(db: SalesControlDB, selectedPipelineIds: string[]) {
  const pipelineIds = new Set(selectedPipelineIds);
  const deals = (db.deals || []).filter((deal) => pipelineIds.has(deal.pipelineId));
  if (!pipelineIds.size) throw new Error("Select at least one pipeline.");
  if (!deals.length) throw new Error("There are no deals in the selected pipelines.");

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CRM-X";
  workbook.subject = "Sales Control Chart";
  workbook.title = "Sales Control Chart";
  workbook.company = db.brand || "CRM-X";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Sales Control Chart", {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
    views: [{ state: "normal", showGridLines: false }],
  });
  const accent = /^#[0-9a-f]{6}$/i.test(db.accent || "") ? (db.accent as string).replace("#", "").toUpperCase() : "16A36A";
  const accentFill = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF" + accent } };
  const rgb = accent.match(/[0-9A-F]{2}/g)!.map((part) => parseInt(part, 16));
  const luminance = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  const headerTextColor = luminance > 0.62 ? "FF171717" : "FFFFFFFF";
  const whiteFont = { name: "Arial", size: 10, bold: true, color: { argb: headerTextColor } };
  const thinGrey = { style: "thin" as const, color: { argb: "FFB7B7B7" } };
  const columns = [
    { header: "Sr.", key: "sr", width: 8 },
    { header: "Customer Name", key: "customer", width: 36.29 },
    { header: "Brand", key: "brand", width: 25.14 },
    { header: "Machine Model", key: "model", width: 43.71 },
    { header: "Type", key: "type", width: 9.14 },
    { header: "Qty", key: "qty", width: 9.14 },
    { header: "Unit prices", key: "unit", width: 17.43 },
    { header: "Total", key: "total", width: 20.14 },
    { header: "Total INR", key: "inr", width: 29.29 },
    { header: "Confirm %", key: "confirm", width: 18.57 },
    { header: "Remarks", key: "remarks", width: 41.57 },
  ];
  sheet.columns = columns.map(({ key, width }) => ({ key, width }));
  sheet.mergeCells("B1:H1");
  sheet.mergeCells("B2:H2");
  sheet.mergeCells("B3:H3");
  sheet.mergeCells("A4:J4");

  const now = new Date();
  const dateText = [String(now.getDate()).padStart(2, "0"), String(now.getMonth() + 1).padStart(2, "0"), String(now.getFullYear()).slice(-2)].join(".");
  const week = Math.ceil((((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000) + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7);
  const owner = safeText(db.users?.[0]?.fullName) || "CRM-X";
  const branch = safeText(db.users?.[0]?.company) || "CRM-X Sales Workspace";
  sheet.getCell("A1").value = "Dated";
  sheet.getCell("B1").value = dateText;
  sheet.getCell("A2").value = "KW";
  sheet.getCell("B2").value = week;
  sheet.getCell("A3").value = "Branch";
  sheet.getCell("B3").value = branch;
  ["A1", "A2", "A3", "I1", "I2", "I3"].forEach((address) => {
    sheet.getCell(address).font = { name: "Arial", size: 10, bold: true };
  });
  const foreignCurrencies = [...new Set(deals.map((deal) => (deal.currency || "INR").toUpperCase()).filter((code) => code !== "INR"))];
  [0, 1].forEach((index) => {
    const currency = foreignCurrencies[index];
    if (currency) {
      sheet.getCell("I" + (index + 1)).value = currency;
      sheet.getCell("K" + (index + 1)).value = { formula: 'IFERROR(GOOGLEFINANCE("CURRENCY:' + currency + 'INR"),0)', result: 0 };
      sheet.getCell("K" + (index + 1)).numFmt = "0.0000";
    }
  });
  sheet.getCell("A4").value = "SALES CONTROLLING CHART " + now.getFullYear() + " - " + owner;
  sheet.getCell("A4").fill = accentFill;
  sheet.getCell("A4").font = { ...whiteFont, size: 13 };
  sheet.getCell("A4").alignment = { vertical: "middle", horizontal: "left" };
  sheet.getCell("K4").fill = accentFill;
  sheet.getRow(4).height = 25;

  const headerRow = sheet.getRow(5);
  columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.fill = accentFill;
    cell.font = whiteFont;
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { top: thinGrey, bottom: thinGrey, left: thinGrey, right: thinGrey };
  });
  headerRow.height = 25;

  const companyById = new Map((db.companies || []).map((company) => [company.id, company]));
  const productById = new Map((db.products || []).map((product) => [product.id, product]));
  const notesByDeal = new Map<string, Array<{ text?: string; at: string }>>();
  (db.dealNotes || []).forEach((note) => {
    const existing = notesByDeal.get(note.dealId) || [];
    existing.push(note);
    notesByDeal.set(note.dealId, existing);
  });
  notesByDeal.forEach((notes) => notes.sort((a, b) => b.at.localeCompare(a.at)));

  deals.forEach((deal, index) => {
    const rowNumber = index + 6;
    const company = companyById.get(deal.companyId);
    const linkedProducts = (deal.productIds || []).map((id) => productById.get(id)).filter(Boolean) as Array<{ name: string; description?: string }>;
    const names = linkedProducts.map((product) => safeText(product.name)).filter(Boolean);
    const descriptions = linkedProducts.map((product) => safeText(product.description)).filter(Boolean);
    const currency = (deal.currency || "INR").toUpperCase();
    const row = sheet.getRow(rowNumber);
    row.values = [
      index + 1,
      [safeText(company?.name) || "—", safeText(company?.city)].filter(Boolean).join("\n"),
      names.length ? names.join("\n") : safeText(deal.name),
      descriptions.join("\n"),
      "",
      1,
      Number(deal.value || 0),
      { formula: "F" + rowNumber + "*G" + rowNumber, result: Number(deal.value || 0) },
      currency === "INR"
        ? { formula: "H" + rowNumber, result: Number(deal.value || 0) }
        : { formula: 'IFERROR(H' + rowNumber + '*GOOGLEFINANCE("CURRENCY:' + currency + 'INR"),0)', result: 0 },
      safeText(deal.stage),
      safeText(notesByDeal.get(deal.id)?.find((note) => safeText(note.text))?.text) || safeText(deal.notes),
    ];
    const visibleValues = row.values.slice(1).map((value) => String(typeof value === "object" ? "" : value ?? ""));
    row.height = Math.min(72, Math.max(30, 18 * Math.max(1, ...visibleValues.map((value) => value.split("\n").length))));
    row.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
      cell.font = { name: "Arial", size: 10, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "center", horizontal: columnNumber === 1 || columnNumber === 6 ? "center" : "left", wrapText: true };
      cell.border = { top: thinGrey, bottom: thinGrey, left: thinGrey, right: thinGrey };
    });
    row.getCell(7).numFmt = currencyNumberFormat(currency);
    row.getCell(8).numFmt = currencyNumberFormat(currency);
    row.getCell(9).numFmt = '"₹" #,##0.00;[Red]-"₹" #,##0.00';
    row.getCell(6).numFmt = "0";
    row.getCell(1).alignment = { vertical: "center", horizontal: "center" };
  });

  const totalRowNumber = deals.length + 6;
  const totalRow = sheet.getRow(totalRowNumber);
  totalRow.getCell(8).value = "TOTAL INR";
  totalRow.getCell(8).font = { ...whiteFont, bold: true };
  totalRow.getCell(8).fill = accentFill;
  totalRow.getCell(9).value = { formula: "SUM(I6:I" + (totalRowNumber - 1) + ")", result: 0 };
  totalRow.getCell(9).numFmt = '"₹" #,##0.00;[Red]-"₹" #,##0.00';
  totalRow.getCell(9).font = { ...whiteFont, bold: true };
  totalRow.getCell(9).fill = accentFill;
  [8, 9].forEach((column) => {
    totalRow.getCell(column).border = { top: thinGrey, bottom: thinGrey, left: thinGrey, right: thinGrey };
    totalRow.getCell(column).alignment = { vertical: "middle", horizontal: column === 9 ? "right" : "center" };
  });
  totalRow.height = 24;
  sheet.autoFilter = { from: "A5", to: "K" + (totalRowNumber - 1) };
  sheet.pageSetup.printArea = "A1:K" + totalRowNumber;
  sheet.pageSetup.margins = { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Sales-Control-Chart-" + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0") + ".xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
