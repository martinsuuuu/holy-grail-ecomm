import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { pesos } from './pdfUtils';
import { available, daysInStock, rollupBy, stockStatus, summarize, type InventoryItem } from './inventoryReport';

const stamp = () => new Date().toISOString().slice(0, 10);

function summaryRows(items: InventoryItem[]): [string, string | number][] {
  const s = summarize(items);
  return [
    ['Products listed', s.products],
    ['On-hand products', s.onHandProducts],
    ['Sourced-on-request products', s.sourcedProducts],
    ['Units on hand', s.units],
    ['Units reserved', s.reserved],
    ['Units available to sell', s.available],
    ['Out of stock products', s.outOfStock],
    ['Fully reserved products', s.fullyReserved],
    ['Inventory value at retail', s.retailValue],
    ['Inventory value at cost', s.costValue],
    ['Potential gross profit', s.potentialProfit],
    ['Potential margin %', s.marginPct == null ? 'n/a' : Number(s.marginPct.toFixed(1))],
    ['On-hand items missing a cost price', s.missingCost],
  ];
}

export function exportInventoryToExcel(items: InventoryItem[]) {
  const wb = XLSX.utils.book_new();

  const summary = XLSX.utils.aoa_to_sheet([
    ['HOLY GRAIL — Inventory Report'],
    [`As of ${stamp()}`],
    [],
    ...summaryRows(items),
  ]);
  summary['!cols'] = [{ wch: 38 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, summary, 'Summary');

  const rollupSheet = (name: string, label: string, key: (i: InventoryItem) => string) => {
    const rows = rollupBy(items, key);
    const sheet = XLSX.utils.aoa_to_sheet([
      [label, 'Products', 'Units', 'Reserved', 'Available', 'Retail Value', 'Cost Value'],
      ...rows.map((r) => [r.label, r.items, r.units, r.reserved, r.available, r.retailValue, r.costValue]),
    ]);
    sheet['!cols'] = [{ wch: 28 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, sheet, name);
  };
  rollupSheet('By Brand', 'Brand', (i) => i.brand);
  rollupSheet('By Item Type', 'Item Type', (i) => i.itemType);

  const detail = XLSX.utils.aoa_to_sheet([
    ['SKU', 'Name', 'Brand', 'Item Type', 'Model', 'Color', 'Size', 'Condition', 'Authenticated', 'Status', 'Stock', 'Reserved', 'Available', 'Price (SRP)', 'Cost', 'Retail Value', 'Days in Stock'],
    ...items.map((i) => [
      i.sku ?? '', i.name, i.brand, i.itemType, i.model ?? '', i.color ?? '', i.size ?? '', i.condition ?? '',
      i.authenticated ? 'Yes' : 'No', stockStatus(i),
      i.type === 'PASABUY' ? '' : i.stock, i.type === 'PASABUY' ? '' : i.reserved, i.type === 'PASABUY' ? '' : available(i),
      i.price, i.costPrice ?? '', i.type === 'PASABUY' ? '' : i.price * Math.max(i.stock, 0), daysInStock(i),
    ]),
  ]);
  detail['!cols'] = [{ wch: 11 }, { wch: 38 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 10 }, { wch: 13 }, { wch: 18 }, { wch: 7 }, { wch: 9 }, { wch: 10 }, { wch: 13 }, { wch: 13 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, detail, 'Items');

  XLSX.writeFile(wb, `inventory-report_${stamp()}.xlsx`);
}

export function exportInventoryToPdf(items: InventoryItem[]) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const marginX = 36;
  const head = { fillColor: [11, 61, 46] as [number, number, number] };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('HOLY GRAIL — Inventory Report', marginX, 44);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`As of ${stamp()}`, marginX, 60);
  doc.setTextColor(20, 20, 20);

  const money = new Set(['Inventory value at retail', 'Inventory value at cost', 'Potential gross profit']);
  autoTable(doc, {
    startY: 76,
    margin: { left: marginX, right: marginX },
    head: [['Summary', '']],
    body: summaryRows(items).map(([k, v]) => [k, money.has(k) ? pesos(v as number) : String(v)]),
    theme: 'striped',
    styles: { fontSize: 9 },
    headStyles: head,
    tableWidth: 330,
  });

  const rollup = (title: string, key: (i: InventoryItem) => string) => {
    const rows = rollupBy(items, key);
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      margin: { left: marginX, right: marginX },
      head: [[title, 'Products', 'Units', 'Reserved', 'Available', 'Retail Value', 'Cost Value']],
      body: rows.map((r) => [r.label, r.items, r.units, r.reserved, r.available, pesos(r.retailValue), pesos(r.costValue)]),
      theme: 'striped',
      styles: { fontSize: 9 },
      headStyles: head,
    });
  };
  rollup('Brand', (i) => i.brand);
  rollup('Item Type', (i) => i.itemType);

  doc.addPage();
  autoTable(doc, {
    startY: 40,
    margin: { left: marginX, right: marginX },
    head: [['SKU', 'Name', 'Brand', 'Type', 'Status', 'Stock', 'Rsvd', 'Avail', 'SRP', 'Cost', 'Days']],
    body: items.map((i) => [
      i.sku ?? '', i.name, i.brand, i.itemType, stockStatus(i),
      i.type === 'PASABUY' ? '-' : i.stock, i.type === 'PASABUY' ? '-' : i.reserved, i.type === 'PASABUY' ? '-' : available(i),
      pesos(i.price), i.costPrice == null ? '-' : pesos(i.costPrice), daysInStock(i),
    ]),
    theme: 'striped',
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: head,
    columnStyles: { 1: { cellWidth: 190 } },
  });

  doc.save(`inventory-report_${stamp()}.pdf`);
}
