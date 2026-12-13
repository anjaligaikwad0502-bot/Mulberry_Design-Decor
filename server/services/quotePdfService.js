import PDFDocument from "pdfkit";
import QuotePdf from "../models/QuotePdf.js";
import { deleteGridFile, storeGridFile } from "./gridFs.js";

const text = (value, max = 180) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const amount = (value) => `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
const functionLabel = (id) => ({
  hm: "Haldi / Mehendi",
  se: "Sangeet / Engagement",
  sangeet: "Sangeet",
  engagement: "Engagement",
  vidhi: "Vidhi",
  reception: "Reception",
  vcr: "Vidhi cum Reception",
}[id] || text(id, 40));

function documentBuffer(write) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    write(doc);
    doc.end();
  });
}

function header(doc, details, enquiryId) {
  doc.fontSize(20).fillColor("#17432f").text("MULBERRY WEDDING PLANNING");
  doc.moveDown(0.3).fontSize(16).fillColor("#222").text("Décor quotation");
  doc.moveDown(0.4).fontSize(10).fillColor("#555");
  if (details.name) doc.text(`Client: ${text(details.name, 80)}`);
  if (details.phone) doc.text(`Mobile: ${text(details.phone, 30)}`);
  if (details.date) doc.text(`Event date: ${text(details.date, 30)}`);
  if (enquiryId) doc.text(`Enquiry ID: ${text(enquiryId, 40)}`);
  doc.moveDown();
}

function section(doc, title) {
  doc.moveDown(0.4).fontSize(12).fillColor("#17432f").text(title);
  doc.moveDown(0.2).fontSize(10).fillColor("#333");
}

export function packageQuotePdfBuffer({ details = {}, enquiryId, pkg, quote, selectedImages = [], upgrades = [] }) {
  return documentBuffer((doc) => {
    header(doc, details, enquiryId);
    section(doc, "Selected package");
    doc.text(`${pkg.tier} · ${pkg.label}`);
    doc.text(`Functions: ${pkg.functions.join(", ")}`);
    doc.text(`Package price: ${amount(quote.packagePrice)}`);

    section(doc, "Selected decor");
    if (!selectedImages.length) doc.text("No decor images selected.");
    selectedImages.forEach((image) => doc.text(`${text(image.title, 120)} · ${functionLabel(image.functionId)}`));

    section(doc, "Paid upgrades");
    if (!upgrades.length) doc.text("No paid upgrades selected.");
    upgrades.forEach((item) => doc.text(`${text(item.title, 120)} · ${amount(item.price)}`));

    doc.moveDown();
    doc.fontSize(11).fillColor("#222").text(`Package price: ${amount(quote.packagePrice)}`, { align: "right" });
    doc.text(`Selected upgrades: ${amount(quote.upgradeTotal)}`, { align: "right" });
    doc.fontSize(14).fillColor("#17432f").text(`Estimated total: ${amount(quote.total)} + GST as applicable`, { align: "right" });
    doc.moveDown().fontSize(9).fillColor("#666").text("Estimate only. No booking or payment is confirmed until the Mulberry team approves it. GST is applicable as stated in the package terms.");
  });
}

export function customQuotePdfBuffer({ details = {}, enquiryId, data }) {
  const quote = data.quote || {};
  const lines = Array.isArray(quote.lines) ? quote.lines : [];
  const galleryImages = Array.isArray(data.galleryImages) ? data.galleryImages : [];
  return documentBuffer((doc) => {
    header(doc, details, enquiryId);
    section(doc, "Customized plan");
    doc.text(`Functions: ${(Array.isArray(data.fns) ? data.fns : []).map((fn) => text(fn, 60)).join(", ") || "Not specified"}`);
    section(doc, "Selected gallery images");
    if (!galleryImages.length) doc.text("No MongoDB gallery images selected.");
    galleryImages.forEach((image) => doc.text(`${text(image.title, 120)} · ${functionLabel(image.functionId)}${image.price > 0 ? ` · ${amount(image.price)}` : ""}`));
    doc.moveDown(0.3);
    section(doc, "Quotation items");
    if (!lines.length) doc.text("No priced items.");
    lines.forEach((line) => {
      doc.text(`${text(line.label, 130)} · Qty ${Number(line.qty || 1)} · ${amount(line.amt)}`);
      if (line.note) doc.fontSize(8).fillColor("#666").text(text(line.note, 180)).fontSize(10).fillColor("#333");
    });
    doc.moveDown();
    doc.fontSize(10).fillColor("#222").text(`Subtotal: ${amount(quote.sub)}`, { align: "right" });
    doc.text(`Logistics & setup: ${amount(quote.extra)}`, { align: "right" });
    doc.text(`GST: ${amount(quote.gst)}`, { align: "right" });
    doc.fontSize(14).fillColor("#17432f").text(`Estimated total: ${amount(quote.total)}`, { align: "right" });
    doc.moveDown().fontSize(9).fillColor("#666").text("Estimate only. Rates and tax are subject to review by the Mulberry team; no booking or payment is confirmed.");
  });
}

export async function saveQuotePdf({ ownerId, enquiryId, quoteHash, buffer }) {
  const fileId = await storeGridFile(buffer, "mulberry-quotation.pdf", "application/pdf", {
    ownerId: ownerId || null,
    enquiryId: enquiryId || null,
  });
  try {
    return await QuotePdf.create({ fileId, ownerId: ownerId || null, enquiryId: enquiryId || null, quoteHash });
  } catch (error) {
    await deleteGridFile(fileId);
    throw error;
  }
}

export async function removeQuotePdf(reference) {
  const pdf = await QuotePdf.findById(reference);
  if (!pdf) return;
  await deleteGridFile(pdf.fileId);
  await pdf.deleteOne();
}

export const safeQuoteText = text;
