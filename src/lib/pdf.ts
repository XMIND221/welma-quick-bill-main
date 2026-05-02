import { jsPDF } from "jspdf";
import { INVOICE_HEADER_BANNER_SRC } from "./invoiceBrand";
import { Invoice, formatDate, formatMoney } from "./invoice";

/** Repli si le fichier local `public/pdf-header-banner.jpg` est absent. */
export const PDF_HEADER_BANNER_URL =
  "https://binding-crimson-4rua3iu2o5.edgeone.app/adaa58b0-0176-4034-9195-76abfd706cd7.jpg";

async function fetchImageAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const r = reader.result;
      if (typeof r === "string") resolve(r);
      else reject(new Error("Lecture image"));
    };
    reader.onerror = () => reject(new Error("FileReader"));
    reader.readAsDataURL(blob);
  });
}

function naturalSizeFromDataUrl(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("decode"));
    img.src = dataUrl;
  });
}

/** Bannière : d’abord fichier versionné (même domaine = pas de blocage CORS), puis CDN. */
async function loadBannerDataUrl(): Promise<string> {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const errors: string[] = [];
  if (origin) {
    try {
      return await fetchImageAsDataUrl(new URL(INVOICE_HEADER_BANNER_SRC, origin).href);
    } catch (e) {
      errors.push(`local: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  try {
    return await fetchImageAsDataUrl(PDF_HEADER_BANNER_URL);
  } catch (e) {
    errors.push(`cdn: ${e instanceof Error ? e.message : String(e)}`);
    throw new Error(errors.join(" | "));
  }
}

function isJpegDataUrl(dataUrl: string) {
  return dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg");
}

/**
 * Génère le PDF : bannière WELMA en haut, puis corps (données dynamiques).
 */
export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;
  const pageW = doc.internal.pageSize.getWidth();
  const contentW = pageW - 2 * margin;
  let y = 12;

  let bannerLoaded = false;
  try {
    const dataUrl = await loadBannerDataUrl();
    const { w, h } = await naturalSizeFromDataUrl(dataUrl);
    const ratio = w / h;
    const maxBannerH = 52;
    let drawW = contentW;
    let drawH = drawW / ratio;
    if (drawH > maxBannerH) {
      drawH = maxBannerH;
      drawW = drawH * ratio;
    }
    const xImg = margin + (contentW - drawW) / 2;
    const format = isJpegDataUrl(dataUrl) ? "JPEG" : "PNG";
    doc.addImage(dataUrl, format, xImg, y, drawW, drawH, undefined, "MEDIUM");
    y += drawH + 5;
    bannerLoaded = true;
  } catch {
    /* en-tête texte de secours */
  }

  if (!bannerLoaded) {
    doc.setFontSize(16);
    doc.text("FACTURE", margin, y);
    y += 8;
    doc.setFontSize(11);
    doc.text(`Numero: ${invoice.number}`, margin, y);
    y += 6;
    doc.text(`Date: ${formatDate(invoice.date)}`, margin, y);
    y += 6;
    doc.text(`Echeance: ${invoice.dueDate ? formatDate(invoice.dueDate) : "Non definie"}`, margin, y);
    y += 10;
  } else {
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.text(`${invoice.number} · ${formatDate(invoice.date)}`, margin, y);
    y += 7;
    doc.text(`Echeance: ${invoice.dueDate ? formatDate(invoice.dueDate) : "Non definie"}`, margin, y);
    y += 9;
    doc.setTextColor(0, 0, 0);
  }

  doc.setFontSize(12);
  doc.text("Entreprise", margin, y);
  doc.text("Client", 110, y);
  y += 6;
  doc.setFontSize(10);
  doc.text(invoice.company.name || "-", margin, y);
  doc.text(invoice.client.name || "-", 110, y);
  y += 5;
  doc.text(invoice.company.phone || "-", margin, y);
  doc.text(invoice.client.whatsapp || invoice.client.phone || "-", 110, y);
  y += 5;
  if (invoice.company.address) doc.text(invoice.company.address, margin, y);
  if (invoice.client.address) doc.text(invoice.client.address, 110, y);
  y += 10;

  doc.setFontSize(10);
  doc.text("Designation", margin, y);
  doc.text("Qte", 118, y);
  doc.text("Prix", 138, y);
  doc.text("Montant", 170, y);
  y += 2;
  doc.line(margin, y, 196, y);
  y += 6;

  invoice.products.forEach((p) => {
    doc.text(p.name || "-", margin, y);
    doc.text(String(p.qty), 118, y);
    doc.text(formatMoney(p.price, invoice.currency), 138, y, { align: "left" });
    doc.text(formatMoney(p.qty * p.price, invoice.currency), 196, y, { align: "right" });
    y += 6;
  });

  y += 4;
  doc.line(120, y, 196, y);
  y += 6;
  const sub = invoice.products.reduce((s, p) => s + p.qty * p.price, 0);
  const total = Math.max(0, sub - (invoice.discount || 0));
  doc.text(`Sous-total: ${formatMoney(sub, invoice.currency)}`, 196, y, { align: "right" });
  y += 6;
  doc.text(`Remise: ${formatMoney(invoice.discount || 0, invoice.currency)}`, 196, y, { align: "right" });
  y += 7;
  doc.setFontSize(12);
  doc.text(`TOTAL: ${formatMoney(total, invoice.currency)}`, 196, y, { align: "right" });

  if (invoice.notes) {
    y += 12;
    doc.setFontSize(10);
    doc.text("Notes:", margin, y);
    y += 5;
    const lines = doc.splitTextToSize(invoice.notes, 180);
    doc.text(lines, margin, y);
  }

  doc.save(`${invoice.number}.pdf`);
}
