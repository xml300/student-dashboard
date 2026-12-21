export type ExportFormat = "csv" | "xlsx" | "pdf";

export type ExportCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

export interface ExportTableOptions {
  /** Base filename with or without extension. */
  filename: string;
  headers: string[];
  rows: ExportCellValue[][];
  /** Optional heading rendered at the top of PDF exports. */
  title?: string;
  /** Optional subtitle rendered below the title in PDF exports. */
  subtitle?: string;
  /** Worksheet tab name for XLSX exports (max 31 chars). */
  sheetName?: string;
}

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

function sanitizeFilename(filename: string, ext: ExportFormat): string {
  const withoutExt = filename.replace(/\.(csv|xlsx|pdf)$/i, "");
  const safeBase =
    withoutExt.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") ||
    "export";
  return `${safeBase}.${ext}`;
}

function formatCellValue(value: ExportCellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function neutralizeFormula(value: string): string {
  return FORMULA_TRIGGER_RE.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: ExportCellValue): string {
  const safe = neutralizeFormula(formatCellValue(value));
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports tabular data to a UTF-8 CSV file (with BOM for Excel compatibility
 * and spreadsheet formula-injection protection).
 */
export function exportToCsv(options: ExportTableOptions): void {
  const { filename, headers, rows } = options;
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerBlobDownload(blob, sanitizeFilename(filename, "csv"));
}

/**
 * Lazily loads `xlsx` and exports tabular data to an Excel workbook.
 */
export async function exportToXlsx(options: ExportTableOptions): Promise<void> {
  const { filename, headers, rows, sheetName = "Report" } = options;
  const XLSX = await import("xlsx");

  const sanitizedRows = rows.map((row) =>
    row.map((cell) => {
      if (typeof cell === "string") return neutralizeFormula(cell);
      if (cell instanceof Date) return cell.toISOString();
      return cell ?? "";
    })
  );

  const sheetData = [headers.map(neutralizeFormula), ...sanitizedRows];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  // Auto-size columns within a reasonable width range
  worksheet["!cols"] = headers.map((header, colIdx) => {
    const maxLen = Math.max(
      header.length,
      ...sanitizedRows.map((r) => String(r[colIdx] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
  });

  const workbook = XLSX.utils.book_new();
  const safeSheetName = sheetName.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Report";
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  XLSX.writeFile(workbook, sanitizeFilename(filename, "xlsx"));
}

/**
 * Lazily loads `jspdf` and `jspdf-autotable` and exports tabular data to PDF.
 * Automatically uses landscape orientation for wide tables (> 6 columns).
 */
export async function exportToPdf(options: ExportTableOptions): Promise<void> {
  const { filename, headers, rows, title, subtitle } = options;
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const orientation = headers.length > 6 ? "landscape" : "portrait";
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });

  let startY = 16;
  if (title) {
    doc.setFontSize(14);
    doc.text(title, 14, startY);
    startY += 6;
  }
  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(subtitle, 14, startY);
    doc.setTextColor(0);
    startY += 6;
  } else if (title) {
    startY += 2;
  }

  const body = rows.map((row) => row.map((cell) => formatCellValue(cell)));

  autoTable(doc, {
    head: [headers],
    body,
    startY,
    styles: {
      fontSize: headers.length > 10 ? 7 : 8,
      cellPadding: 2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    theme: "grid",
  });

  doc.save(sanitizeFilename(filename, "pdf"));
}

/**
 * Unified entry point for exporting tabular data in CSV, XLSX, or PDF format.
 */
export async function exportTable(
  format: ExportFormat,
  options: ExportTableOptions
): Promise<void> {
  if (format === "csv") {
    exportToCsv(options);
    return;
  }
  if (format === "xlsx") {
    await exportToXlsx(options);
    return;
  }
  await exportToPdf(options);
}
