// src/lib/exportUtils.ts
import * as XLSX from 'xlsx';
import { sanitizeSpreadsheetCell } from './security';

export interface TabularExportOptions {
  instituteName?: string;
  title: string;
  filtersSummary?: string;
  columns: string[];
  rows: (string | number)[][];
  filename?: string;
  sheetName?: string;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildWorksheet(options: TabularExportOptions): XLSX.WorkSheet {
  const {
    instituteName = 'E-Institute',
    title,
    filtersSummary,
    columns,
    rows,
  } = options;

  const headerBlock: (string | number)[][] = [
    [instituteName],
    [title],
    [filtersSummary ? `Filters: ${filtersSummary}` : 'Filters: All Records', `Generated: ${new Date().toLocaleString()}`],
    [],
    columns,
    ...rows.map((r) => r.map((cell) => sanitizeSpreadsheetCell(cell ?? '') as string | number)),
  ];

  const ws = XLSX.utils.aoa_to_sheet(headerBlock);
  ws['!cols'] = columns.map((col, idx) => {
    const maxCell = rows.reduce((max, r) => Math.max(max, String(r[idx] ?? '').length), col.length);
    return { wch: Math.min(Math.max(maxCell + 4, 12), 42) };
  });
  return ws;
}

export function downloadTableExcel(options: TabularExportOptions) {
  const ws = buildWorksheet(options);
  const wb = XLSX.utils.book_new();
  const safeSheet = (options.sheetName || 'Report').slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, safeSheet);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const safeName = (options.filename || options.title).replace(/[^a-z0-9_-]+/gi, '_').toLowerCase();
  triggerDownload(
    new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `${safeName}.xlsx`
  );
}

export function downloadTableCsv(options: TabularExportOptions) {
  const sanitizedRows = options.rows.map((r) =>
    r.map((cell) => sanitizeSpreadsheetCell(cell ?? '') as string | number)
  );
  const ws = XLSX.utils.aoa_to_sheet([options.columns, ...sanitizedRows]);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const safeName = (options.filename || options.title).replace(/[^a-z0-9_-]+/gi, '_').toLowerCase();
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${safeName}.csv`);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  triggerDownload(blob, filename);
}
