import express from "express";
import mongoose from "mongoose";
import Enquiry from "../models/Enquiry.js";
import QuotePdf from "../models/QuotePdf.js";
import { nextEnquiryId } from "../models/Counter.js";
import ClientAccount from "../models/ClientAccount.js";
import { requireAuth } from "../middleware/auth.js";
import {
  buildPackageQuote,
  customQuoteFingerprint,
  normalizeCustomGallery,
  packageQuoteFingerprint,
} from "../services/packageQuote.js";
import { isValidGridId } from "../services/gridFs.js";
import {
  customQuotePdfBuffer,
  packageQuotePdfBuffer,
  removeQuotePdf,
  saveQuotePdf,
} from "../services/quotePdfService.js";
import { normalizePhone } from "../utils/phone.js";
import {
  sendEnquiryNotification,
  sendEnquiryThanks,
} from "../services/whatsappService.js";

const router = express.Router();

// Every enquiry route needs a login.
//   client -> only enquiries owned by their account
//   staff  -> all enquiries
router.use(requireAuth());
// A client token must belong to an account (old phone-OTP tokens are signed out).
router.use((req, res, next) =>
  req.user.role === "client" && !req.user.id
    ? res.status(401).json({ success: false, message: "Please sign in again." })
    : next()
);

// Convert a database document into the enquiry object the website uses.
function toApp(doc) {
  const legacy = !(doc.data && Object.keys(doc.data).length);
  const d = legacy ? {} : doc.data;
  let eventDate = doc.eventDate;
  if (legacy && eventDate) {
    const t = new Date(eventDate);
    if (!Number.isNaN(t.getTime())) eventDate = t.toISOString().slice(0, 10);
  }
  return {
    // defaults keep old (first-version) enquiries from breaking the screens
    fns: [],
    req: {},
    cart: [],
    venue: 0,
    adj: 0,
    disc: { t: "%", v: 0 },
    name: doc.clientName,
    phone: doc.phone,
    email: doc.email,
    date: eventDate,
    culture: doc.culture,
    guests: doc.guestCount,
    budget: doc.budget,
    ...d,
    id: doc.appId || String(doc._id),
    accountEmail: doc.get("ownerEmail") || null, // email of the client account that owns it
    weddingBookingRef: doc.get("weddingBookingRef") || null,
    status: doc.status,
    createdAt: doc.createdAt,
    whatsapp: doc.notify?.whatsapp || null,
    whatsappNotification: doc.notify?.whatsappNotification || null,
    legacyFunctions: legacy ? doc.functions || [] : undefined,
  };
}

function findByAnyId(id) {
  const or = [{ appId: id }];
  if (mongoose.isValidObjectId(id)) or.push({ _id: id });
  return Enquiry.findOne({ $or: or });
}

const tenDigits = (v) => {
  let s = String(v || "").replace(/\D/g, "");
  if (s.length === 12 && s.startsWith("91")) s = s.slice(2);
  if (s.length === 11 && s.startsWith("0")) s = s.slice(1);
  return s.length === 10;
};
const validEmail = (v) => String(v).trim().length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());

const canAccess = (user, doc) => user.role === "staff" || (!!doc.get("ownerId") && doc.get("ownerId") === user.id);

// POST: save a new enquiry
router.post("/", async (req, res) => {
  let createdPdfReference = null;
  try {
    const d = req.body?.data;
    if (!d || typeof d !== "object") {
      return res.status(400).json({ success: false, message: "Enquiry data is missing." });
    }
    if (!d.name || !d.phone || !d.date || !d.culture) {
      return res.status(400).json({
        success: false,
        message: "Name, phone, event date and culture are required.",
      });
    }

    if (!tenDigits(d.phone)) {
      return res.status(400).json({ success: false, message: "Mobile number must be exactly 10 digits." });
    }
    if (d.email && !validEmail(d.email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }

    // A client always owns what they submit (their verified phone).
    // Staff can enter an enquiry on behalf of a client using the client's phone number.
    // Staff can enter an enquiry for a client; it is linked to the account with the same email, if one exists.
    let ownerId = null;
    let ownerEmail = null;
    if (req.user.role === "client") {
      ownerId = req.user.id;
      ownerEmail = req.user.email;
    } else if (d.email) {
      const acct = await ClientAccount.findOne({ email: String(d.email).trim().toLowerCase() }, "_id email");
      if (acct) {
        ownerId = String(acct._id);
        ownerEmail = acct.email;
      }
    }

    // Package enquiries: the server works out the price from the price list
    let packageBuild = null;
    if (d.kind === "package") {
      packageBuild = await buildPackageQuote(d.sel, d.selectedImageIds, d.upgradeImageIds);
      if (!packageBuild) {
        return res.status(400).json({ success: false, message: "Please choose a valid package." });
      }
    }

    const appId = await nextEnquiryId();
    const data = { ...d, id: appId, status: "New" };
    if (req.user.role === "client") {
      // server-managed fields: a client must not be able to fake these
      ["viewedAt", "accountEmail", "weddingBookingRef", "whatsapp", "createdAt"].forEach((k) => delete data[k]);
    }

    let pdfReference = null;
    let total = 0;
    let packageLabel = "";
    if (packageBuild) {
      const { pkg, quote, selectedImages, upgrades } = packageBuild;
      const details = { name: d.name, phone: d.phone, date: d.date, culture: d.culture };
      const quoteHash = packageQuoteFingerprint(packageBuild, details);
      let pdf = null;
      if (d.pdfReference) {
        if (!isValidGridId(d.pdfReference)) {
          return res.status(400).json({ success: false, message: "Quotation PDF reference is invalid. Download the updated quotation again." });
        }
        pdf = await QuotePdf.findById(d.pdfReference);
        if (
          !pdf ||
          (req.user.role !== "staff" && pdf.ownerId !== req.user.id) ||
          pdf.quoteHash !== quoteHash ||
          (pdf.enquiryId && pdf.enquiryId !== appId)
        ) {
          return res.status(409).json({ success: false, message: "The quotation changed or expired. Download the updated quotation before submitting." });
        }
      } else {
        const buffer = await packageQuotePdfBuffer({
          details,
          enquiryId: appId,
          pkg,
          quote,
          selectedImages,
          upgrades,
        });
        pdf = await saveQuotePdf({
          ownerId: ownerId || null,
          enquiryId: appId,
          quoteHash,
          buffer,
        });
        createdPdfReference = String(pdf._id);
      }
      if (!pdf.enquiryId) {
        pdf.enquiryId = appId;
        await pdf.save();
      }
      pdfReference = String(pdf._id);
      total = quote.total;
      packageLabel = pkg.label;
      data.kind = "package";
      data.tier = pkg.tier;
      data.pkg = pkg;
      data.selectedImageIds = packageBuild.canonicalIds.selectedImageIds;
      data.upgradeImageIds = packageBuild.canonicalIds.upgradeImageIds;
      data.selectedImages = selectedImages;
      data.upgrades = upgrades;
      data.quote = quote;
      data.pdfReference = pdfReference;
      data.fns = [];
      data.req = {};
      data.cart = [];
      data.venue = 0;
      data.adj = 0;
      data.disc = { t: "%", v: 0 };
      data.venueText = String(d.venueText || "").slice(0, 120);
      data.notes = String(d.notes || "").slice(0, 500);
      data.guests = Number(d.guests) > 0 ? Math.min(Number(d.guests), 5000) : undefined;
    } else {
      const normalized = await normalizeCustomGallery(d, { allowAdjustments: req.user.role === "staff" });
      Object.assign(data, normalized);
      const needsQuotePdf = Boolean(d.pdfReference || (d.kind === "custom" && d.quote));
      if (needsQuotePdf) {
        const quoteHash = customQuoteFingerprint(normalized);
        let pdf = null;
        if (d.pdfReference) {
          if (!isValidGridId(d.pdfReference)) {
            return res.status(400).json({ success: false, message: "Quotation PDF reference is invalid. Download the updated quotation again." });
          }
          pdf = await QuotePdf.findById(d.pdfReference);
          if (
            !pdf ||
            (req.user.role !== "staff" && pdf.ownerId !== req.user.id) ||
            pdf.quoteHash !== quoteHash ||
            (pdf.enquiryId && pdf.enquiryId !== appId)
          ) {
            return res.status(409).json({ success: false, message: "The quotation changed or expired. Download the updated quotation before submitting." });
          }
        } else {
          const buffer = await customQuotePdfBuffer({
            details: { name: d.name, phone: d.phone, date: d.date },
            enquiryId: appId,
            data: normalized,
          });
          pdf = await saveQuotePdf({
            ownerId: ownerId || null,
            enquiryId: appId,
            quoteHash,
            buffer,
          });
          createdPdfReference = String(pdf._id);
        }
        if (!pdf.enquiryId) {
          pdf.enquiryId = appId;
          await pdf.save();
        }
        pdfReference = String(pdf._id);
        data.pdfReference = pdfReference;
      }
      delete data.kind; // only the package route may set these
      delete data.pkg;
    }

    // Clients cannot set prices or discounts.
    if (req.user.role === "client") {
      data.adj = 0;
      data.disc = { t: "%", v: 0 };
    }

    await Enquiry.create({
      appId,
      ownerId,
      ownerEmail,
      status: "New",
      data,
      clientName: d.name,
      phone: d.phone,
      email: d.email,
      eventDate: d.date,
      culture: d.culture,
    });

    const mark = async (field, status) => {
      try {
        await Enquiry.updateOne(
          { appId },
          { $set: { [`notify.${field}`]: status, "notify.at": new Date() } }
        );
      } catch (error) {
        console.error("Save WhatsApp notification status error:", error.message);
      }
    };
    const deliver = async (field, send, label) => {
      let status;
      try {
        status = await send();
      } catch (error) {
        console.error(`${label}:`, error.message);
        status = "failed";
      }
      await mark(field, status);
      return status;
    };
    const clientPhone = normalizePhone(d.phone) || String(d.phone);
    const [whatsapp, whatsappNotification] = await Promise.all([
      deliver(
        "whatsapp",
        () => sendEnquiryThanks({ phone: clientPhone, name: d.name, enquiryId: appId }),
        "WhatsApp error"
      ),
      deliver(
        "whatsappNotification",
        () =>
          sendEnquiryNotification({
            name: d.name,
            phone: clientPhone,
            enquiryId: appId,
            packageLabel: packageLabel || (Array.isArray(d.fns) ? d.fns.join(", ") : "Customized wedding"),
            total: total || Number(data.quote?.total) || 0,
          }),
        "WhatsApp enquiry notification error"
      ),
    ]);

    res.status(201).json({
      success: true,
      data: {
        appId,
        status: "New",
        whatsapp,
        whatsappNotification,
        pdfReference,
        pkg: packageBuild?.pkg,
        quote: packageBuild?.quote,
      },
    });
  } catch (error) {
    if (createdPdfReference) await removeQuotePdf(createdPdfReference).catch((cleanupError) => console.error("Quotation PDF cleanup failed:", cleanupError.message));
    if (/selected gallery images|selected image|customization gallery|cart upgrades|image IDs|gallery upgrade quantity|gallery upgrade can only appear|quoted gallery upgrade/.test(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Create enquiry error:", error.message);
    res.status(500).json({ success: false, message: "Could not save the enquiry." });
  }
});

// GET: list
router.get("/", async (req, res) => {
  try {
    const filter = req.user.role === "staff" ? {} : { ownerId: req.user.id };
    const docs = await Enquiry.find(filter).sort({ createdAt: -1 }).limit(2000);
    res.json({ success: true, count: docs.length, data: docs.map(toApp) });
  } catch (error) {
    console.error("List enquiries error:", error.message);
    res.status(500).json({ success: false, message: "Could not load enquiries." });
  }
});

// GET: one
router.get("/:id", async (req, res) => {
  try {
    const doc = await findByAnyId(req.params.id);
    // 404 (not 403) so a client cannot discover other clients' enquiry ids
    if (!doc || !canAccess(req.user, doc)) {
      return res.status(404).json({ success: false, message: "Enquiry not found" });
    }
    res.json({ success: true, data: toApp(doc) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Could not load the enquiry." });
  }
});

// PUT: staff edit (quote, status, notes ...)
router.put("/:id", requireAuth("staff"), async (req, res) => {
  try {
    const doc = await findByAnyId(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: "Enquiry not found" });

    const d = req.body?.data;
    if (!d || typeof d !== "object") {
      return res.status(400).json({ success: false, message: "Enquiry data is missing." });
    }

    let status = String(req.body.status || d.status || doc.status);
    // Only /api/wedding-bookings can move an enquiry into or out of "Booked".
    if (doc.status === "Booked" || status === "Booked") status = doc.status;

    const next = { ...d, id: doc.appId || String(doc._id), status };
    // An out-of-date admin screen must never overwrite the verified package facts.
    const prev = doc.data && Object.keys(doc.data).length ? doc.data : null;
    if (prev && prev.kind === "package") {
      next.kind = prev.kind;
      next.tier = prev.tier;
      next.pkg = prev.pkg;
      ["quote", "selectedImages", "upgrades", "selectedImageIds", "upgradeImageIds", "pdfReference"].forEach((key) => {
        if (prev[key] !== undefined) next[key] = prev[key];
      });
    }
    doc.data = next;
    doc.markModified("data");
    doc.status = status;
    if (d.name) doc.clientName = d.name;
    if (d.phone) doc.phone = d.phone;
    if (d.email !== undefined) doc.email = d.email;
    if (d.date) doc.eventDate = d.date;
    if (d.culture) doc.culture = d.culture;
    await doc.save();

    res.json({ success: true });
  } catch (error) {
    console.error("Update enquiry error:", error.message);
    res.status(500).json({ success: false, message: "Could not update the enquiry." });
  }
});

// DELETE: staff only
router.delete("/:id", requireAuth("staff"), async (req, res) => {
  try {
    const doc = await findByAnyId(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: "Enquiry not found" });
    if (doc.status === "Booked") {
      return res.status(409).json({ success: false, message: "Cancel the wedding booking before deleting this enquiry." });
    }
    await doc.deleteOne();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: "Could not delete the enquiry." });
  }
});

export default router;
