import express from "express";
import QuotePdf from "../models/QuotePdf.js";
import { requireAuth } from "../middleware/auth.js";
import { isValidGridId, streamGridFile } from "../services/gridFs.js";
import {
  buildPackageQuote,
  customQuoteFingerprint,
  normalizeCustomGallery,
  packageQuoteFingerprint,
} from "../services/packageQuote.js";
import {
  customQuotePdfBuffer,
  packageQuotePdfBuffer,
  saveQuotePdf,
} from "../services/quotePdfService.js";

const router = express.Router();
router.use(requireAuth());

router.post("/pdf", async (req, res) => {
  let saved;
  try {
    const body = req.body || {};
    const details = body.details && typeof body.details === "object" ? body.details : {};
    let buffer;
    let quoteHash;

    if (body.kind === "package") {
      const built = await buildPackageQuote(body.selection, body.selectedImageIds, body.upgradeImageIds);
      if (!built) return res.status(400).json({ success: false, message: "Please choose a valid package." });
      quoteHash = packageQuoteFingerprint(built, details);
      buffer = await packageQuotePdfBuffer({
        details,
        pkg: built.pkg,
        quote: built.quote,
        selectedImages: built.selectedImages,
        upgrades: built.upgrades,
      });
    } else if (body.kind === "custom") {
      if (!body.data || typeof body.data !== "object") {
        return res.status(400).json({ success: false, message: "Customized quotation data is missing." });
      }
      const data = await normalizeCustomGallery(body.data, { allowAdjustments: req.user.role === "staff" });
      quoteHash = customQuoteFingerprint(data);
      buffer = await customQuotePdfBuffer({ details, data });
    } else {
      return res.status(400).json({ success: false, message: "Choose a valid quotation type." });
    }

    saved = await saveQuotePdf({
      ownerId: req.user.role === "client" ? req.user.id : null,
      quoteHash,
      buffer,
    });
    res
      .set("X-PDF-Reference", String(saved._id))
      .set("Content-Type", "application/pdf")
      .set("Content-Disposition", 'attachment; filename="mulberry-quotation.pdf"')
      .send(buffer);
  } catch (error) {
    if (/selected gallery images|selected image|customization gallery|cart upgrades|image IDs|gallery upgrade quantity|gallery upgrade can only appear|quoted gallery upgrade/.test(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Create quotation PDF error:", error.message);
    res.status(500).json({ success: false, message: "Could not create the quotation PDF." });
  }
});

router.get("/:id", async (req, res) => {
  if (!isValidGridId(req.params.id)) return res.status(404).json({ success: false, message: "Quotation PDF not found." });
  try {
    const pdf = await QuotePdf.findById(req.params.id);
    if (!pdf || (req.user.role !== "staff" && pdf.ownerId !== req.user.id)) {
      return res.status(404).json({ success: false, message: "Quotation PDF not found." });
    }
    const found = await streamGridFile(pdf.fileId, res, "mulberry-quotation.pdf", { privateCache: true, attachment: true });
    if (!found && !res.headersSent) return res.status(404).json({ success: false, message: "Quotation PDF file not found." });
  } catch (error) {
    console.error("Download quotation PDF error:", error.message);
    if (!res.headersSent) res.status(500).json({ success: false, message: "Could not download the quotation PDF." });
  }
});

export default router;
