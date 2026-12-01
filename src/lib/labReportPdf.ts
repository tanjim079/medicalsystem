import jsPDF from "jspdf";
import type { LaboratoryReport, TestParameter } from "../types/laboratory";

/**
 * Builds the laboratory report as a native A4 PDF (vector text, selectable, searchable)
 * instead of a screenshot, so it prints crisply and long result tables paginate cleanly.
 */

// Layout (mm)
const PAGE_W = 210;
const PAGE_H = 297;
const M = 16; // side margin
const CONTENT_W = PAGE_W - M * 2;
const FOOTER_H = 14;
const BOTTOM = PAGE_H - FOOTER_H - 6;

// Colours
const NAVY: [number, number, number] = [30, 58, 138];
const INK: [number, number, number] = [17, 24, 39];
const MUTED: [number, number, number] = [100, 116, 139];
const RULE: [number, number, number] = [203, 213, 225];
const ROW_ALT: [number, number, number] = [248, 250, 252];
const HIGH: [number, number, number] = [185, 28, 28];
const LOW: [number, number, number] = [194, 65, 12];

// Results table columns (x offsets from M, widths)
const COLS = [
  { key: "name", label: "Test parameter", w: 64 },
  { key: "value", label: "Result", w: 34 },
  { key: "unit", label: "Unit", w: 26 },
  { key: "range", label: "Reference range", w: CONTENT_W - 64 - 34 - 26 },
] as const;

const fmtDate = (value?: string) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const flagLabel = (flag?: TestParameter["flag"]) => {
  switch (flag) {
    case "high": return "H";
    case "low": return "L";
    case "critical": return "Critical";
    case "abnormal": return "Abnormal";
    default: return "";
  }
};

async function loadImage(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadLabReportPdf(report: LaboratoryReport, filename: string) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = await loadImage(`${import.meta.env.BASE_URL}ruet-logo.png`);
  const reportId = report.id.substring(0, 8).toUpperCase();
  const reportDate = report.validatedAt || report.completedAt || report.requestedAt;

  const setText = (size: number, color = INK, style: "normal" | "bold" = "normal") => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  /* ── Letterhead (first page) ── */
  let y = 14;
  if (logo) doc.addImage(logo, "PNG", M, y, 20, 20);
  const headX = logo ? M + 25 : M;
  setText(16, NAVY, "bold");
  doc.text("RUET HEALTH COMPLEX", headX, y + 7);
  setText(9.5, INK);
  doc.text("Rajshahi University of Engineering & Technology", headX, y + 12.5);
  setText(8.5, MUTED);
  doc.text("Kazla, Rajshahi-6204, Bangladesh", headX, y + 17);

  setText(12, NAVY, "bold");
  doc.text("LABORATORY REPORT", PAGE_W - M, y + 7, { align: "right" });
  setText(8.5, MUTED);
  doc.text(`Report No. ${reportId}`, PAGE_W - M, y + 12.5, { align: "right" });
  doc.text(`Date: ${fmtDate(reportDate)}`, PAGE_W - M, y + 17, { align: "right" });

  y += 25;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.line(M, y, PAGE_W - M, y);

  /* ── Patient details ── */
  y += 6;
  const details: [string, string][] = [
    ["Patient name", report.patientName || "—"],
    ["Patient ID", report.patientId || "—"],
    ["Status", report.status === "Validated" || report.status === "Completed" ? "Final" : report.status || "—"],
    ["Department", report.category || "Pathology"],
    ["Sample received", fmtDate(report.requestedAt)],
    ["Reported", fmtDate(report.completedAt || report.validatedAt)],
  ];
  const boxH = 6 + Math.ceil(details.length / 2) * 6.5;
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.25);
  doc.setFillColor(...ROW_ALT);
  doc.roundedRect(M, y, CONTENT_W, boxH, 1.5, 1.5, "FD");
  details.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + 4 + col * (CONTENT_W / 2);
    const ry = y + 7 + row * 6.5;
    setText(8.5, MUTED);
    doc.text(label, x, ry);
    setText(9.5, INK, "bold");
    const maxW = CONTENT_W / 2 - 34;
    doc.text(doc.splitTextToSize(value, maxW)[0], x + 28, ry);
  });
  y += boxH + 9;

  /* ── Test title ── */
  setText(12, INK, "bold");
  doc.text(report.testName || "Test results", M, y);
  y += 4;

  /* ── Results table ── */
  const rowPad = 2.2;
  const lineH = 4.2;

  const drawTableHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(M, y, CONTENT_W, 7.5, "F");
    setText(8.5, [255, 255, 255], "bold");
    let x = M;
    COLS.forEach((c) => {
      doc.text(c.label, x + 2.5, y + 5);
      x += c.w;
    });
    y += 7.5;
  };

  const newPage = () => {
    doc.addPage();
    y = 16;
    setText(8.5, MUTED);
    doc.text(`${report.patientName} · ${report.patientId} · ${report.testName}`, M, y);
    doc.text(`Report No. ${reportId} (continued)`, PAGE_W - M, y, { align: "right" });
    y += 5;
  };

  drawTableHeader();
  const params = report.parameters || [];
  if (params.length === 0) {
    setText(9.5, MUTED);
    doc.text("No result values were recorded for this test.", M + 2.5, y + 6);
    y += 10;
  }

  params.forEach((p, idx) => {
    const flagged = p.flag && p.flag !== "normal";
    const valueText = `${p.value ?? "—"}${flagged ? `  ${flagLabel(p.flag)}` : ""}`;
    doc.setFontSize(9.5);
    const cells = [
      doc.splitTextToSize(p.name || "—", COLS[0].w - 5),
      doc.splitTextToSize(valueText, COLS[1].w - 5),
      doc.splitTextToSize(p.unit || "—", COLS[2].w - 5),
      doc.splitTextToSize(p.referenceRange || "—", COLS[3].w - 5),
    ];
    const lines = Math.max(...cells.map((c) => c.length));
    const rowH = lines * lineH + rowPad * 2;

    if (y + rowH > BOTTOM) {
      newPage();
      drawTableHeader();
    }

    if (idx % 2 === 1) {
      doc.setFillColor(...ROW_ALT);
      doc.rect(M, y, CONTENT_W, rowH, "F");
    }

    let x = M;
    cells.forEach((text, ci) => {
      const ty = y + rowPad + 3.2;
      if (ci === 1) {
        const color = p.flag === "high" || p.flag === "critical" ? HIGH : p.flag === "low" ? LOW : INK;
        setText(9.5, flagged ? color : INK, "bold");
      } else if (ci === 0 || ci === 3) {
        setText(9.5, INK);
      } else {
        setText(9.5, MUTED);
      }
      doc.text(text, x + 2.5, ty, { lineHeightFactor: 1.25 });
      x += COLS[ci].w;
    });

    y += rowH;
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.2);
    doc.line(M, y, PAGE_W - M, y);
  });

  if (params.some((p) => p.flag && p.flag !== "normal")) {
    y += 4.5;
    setText(7.5, MUTED);
    doc.text("H = above reference range, L = below reference range. Flagged values are shown in colour.", M, y);
  }

  /* ── Remarks & interpretation ── */
  const block = (title: string, body?: string) => {
    if (!body || !body.trim()) return;
    y += 8;
    setText(9.5, INK);
    const text = doc.splitTextToSize(body.trim(), CONTENT_W);
    const needed = 5 + text.length * 4.6;
    if (y + needed > BOTTOM) newPage();
    setText(10, INK, "bold");
    doc.text(title, M, y);
    y += 5;
    setText(9.5, INK);
    doc.text(text, M, y, { lineHeightFactor: 1.35 });
    y += text.length * 4.6;
  };
  block("Remarks", report.remarks);
  block("Interpretation", report.interpretation);

  /* ── Signature ── */
  const sigH = 24;
  if (y + sigH + 12 > BOTTOM) newPage();
  y = Math.max(y + 20, Math.min(BOTTOM - sigH, y + 34));
  const sigX = PAGE_W - M - 62;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.3);
  doc.line(sigX, y, PAGE_W - M, y);
  setText(10, INK, "bold");
  doc.text(report.reportedByName || "Pathologist", sigX + 31, y + 5, { align: "center" });
  setText(8.5, MUTED);
  doc.text("Consultant Pathologist", sigX + 31, y + 9.5, { align: "center" });
  doc.text("RUET Health Complex", sigX + 31, y + 13.5, { align: "center" });

  /* ── Footer on every page ── */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.25);
    doc.line(M, PAGE_H - FOOTER_H, PAGE_W - M, PAGE_H - FOOTER_H);
    setText(7.5, MUTED);
    doc.text(
      "Electronically generated report, validated by the reporting pathologist. No signature required.",
      M,
      PAGE_H - FOOTER_H + 5
    );
    doc.text(`Page ${i} of ${pages}`, PAGE_W - M, PAGE_H - FOOTER_H + 5, { align: "right" });
  }

  doc.setProperties({
    title: `Laboratory Report ${reportId} - ${report.patientName}`,
    subject: report.testName,
    author: "RUET Health Complex",
  });
  doc.save(filename);
}
