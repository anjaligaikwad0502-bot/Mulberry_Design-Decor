import express from "express";
import mongoose from "mongoose";
import Enquiry from "../models/Enquiry.js";
import WeddingBooking, { nextWeddingBookingId } from "../models/WeddingBooking.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// Staff only. Clients can never reach any of these routes.
router.use(requireAuth("staff"));

const hasData = (doc) => doc.data && Object.keys(doc.data).length > 0;

function findEnquiry(id) {
  const or = [{ appId: id }];
  if (mongoose.isValidObjectId(id)) or.push({ _id: id });
  return Enquiry.findOne({ $or: or });
}

const snapshotOf = (d) => ({
  kind: d.kind || "custom",
  tier: d.tier || null,
  pkg: d.pkg || null,
  fns: d.fns || [],
  req: d.req || {},
  cart: d.cart || [],
  venue: d.venue ?? null,
  venueText: d.venueText || "",
  guests: d.guests ?? null,
  notes: d.notes || "",
  adj: d.adj || 0,
  disc: d.disc || { t: "%", v: 0 },
});

const toApp = (b) => {
  const s = b.snapshot || {};
  const title =
    b.kind === "package"
      ? `${b.tier} package · ${((s.pkg && s.pkg.functions) || []).join(" + ")}`
      : (s.fns || []).join(", ") || "Customized wedding";
  return {
    id: String(b._id),
    ref: b.ref,
    enquiryId: b.enquiryId,
    status: b.status,
    clientName: b.clientName,
    phone: b.phone,
    verifiedPhone: b.ownerPhone,
    email: b.email,
    eventDate: b.eventDate,
    culture: b.culture,
    kind: b.kind,
    tier: b.tier,
    title,
    venueText: s.venueText || "",
    guests: s.guests ?? null,
    quote: b.quote,
    confirmedBy: b.confirmedBy,
    confirmedAt: b.confirmedAt,
    cancelledAt: b.cancelledAt,
  };
};

// Dashboard figures, counted by MongoDB (not in the browser).
router.get("/stats", async (_req, res) => {
  try {
    const [eAgg, bAgg] = await Promise.all([
      Enquiry.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      WeddingBooking.aggregate([{ $group: { _id: "$status", n: { $sum: 1 }, value: { $sum: "$quote.amount" } } }]),
    ]);
    const byStatus = {};
    eAgg.forEach((r) => {
      const k = r._id || "New";
      byStatus[k] = (byStatus[k] || 0) + r.n;
    });
    const n = (s) => byStatus[s] || 0;
    let totalBookings = 0;
    let bookedValue = 0;
    bAgg.forEach((r) => {
      if (r._id !== "Cancelled") {
        totalBookings += r.n;
        bookedValue += r.value || 0;
      }
    });
    res.json({
      success: true,
      totalEnquiries: Object.values(byStatus).reduce((a, b) => a + b, 0),
      totalBookings,
      bookedValue,
      byStatus,
      pending: n("New") + n("In Review") + n("Quote Sent"), // still being worked on
    });
  } catch (error) {
    console.error("Stats error:", error.message);
    res.status(500).json({ success: false, message: "Could not load figures." });
  }
});

router.get("/", async (_req, res) => {
  try {
    const docs = await WeddingBooking.find({}).sort({ confirmedAt: -1 }).limit(1000);
    res.json({ success: true, data: docs.map(toApp) });
  } catch {
    res.status(500).json({ success: false, message: "Could not load wedding bookings." });
  }
});

// Confirm an enquiry as a wedding booking. Never happens automatically.
router.post("/", async (req, res) => {
  let booking = null;
  try {
    const doc = await findEnquiry(String(req.body?.enquiryId || ""));
    if (!doc) return res.status(404).json({ success: false, message: "Enquiry not found." });
    if (["Declined", "Closed"].includes(doc.status)) {
      return res.status(400).json({ success: false, message: "This enquiry is closed. Reopen it first." });
    }

    const d = hasData(doc) ? doc.data : { fns: doc.get("functions") || [] };
    const isPackage = d.kind === "package";

    // Packages: the server's own verified price. Customized: the quotation staff were looking at.
    const amount = isPackage ? Number(d.pkg && d.pkg.price) : Number(req.body?.quoteAmount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 1e9) {
      return res.status(400).json({ success: false, message: "The quotation amount is missing." });
    }

    const appId = doc.appId || String(doc._id);
    if (await WeddingBooking.exists({ activeKey: appId })) {
      return res.status(409).json({ success: false, message: "This enquiry is already a confirmed booking." });
    }

    booking = await WeddingBooking.create({
      ref: await nextWeddingBookingId(),
      enquiryId: appId,
      activeKey: appId,
      ownerPhone: doc.ownerPhone,
      clientName: doc.clientName,
      phone: doc.phone,
      email: doc.email,
      eventDate: doc.eventDate,
      culture: doc.culture,
      kind: isPackage ? "package" : "custom",
      tier: isPackage ? d.tier : undefined,
      snapshot: snapshotOf(d),
      quote: { amount, basis: isPackage ? "package price (+ GST as applicable)" : "staff quotation" },
      confirmedBy: req.user.username,
      confirmedAt: new Date(),
    });

    // Enquiry and booking stay separate records; the enquiry just links to the booking.
    doc.status = "Booked";
    doc.set("weddingBookingRef", booking.ref); // strict:false field, so use set/get
    await doc.save();

    res.status(201).json({ success: true, data: toApp(booking) });
  } catch (error) {
    if (booking) await WeddingBooking.deleteOne({ _id: booking._id }).catch(() => {}); // keep both sides consistent
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "This enquiry is already a confirmed booking." });
    }
    console.error("Confirm booking error:", error.message);
    res.status(500).json({ success: false, message: "Could not confirm the booking." });
  }
});

// Mark completed, or cancel (a cancelled booking returns its enquiry to "In Review")
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    const b = await WeddingBooking.findById(req.params.id);
    if (!b) return res.status(404).json({ success: false, message: "Booking not found." });

    const status = req.body?.status;
    if (!["Completed", "Cancelled"].includes(status) || b.status !== "Confirmed") {
      return res.status(400).json({ success: false, message: "That change is not possible." });
    }

    b.status = status;
    if (status === "Cancelled") {
      b.activeKey = undefined; // frees the enquiry to be confirmed again later
      b.cancelledBy = req.user.username;
      b.cancelledAt = new Date();
      const doc = await Enquiry.findOne({ appId: b.enquiryId });
      if (doc && doc.status === "Booked") {
        doc.status = "In Review";
        doc.set("weddingBookingRef", undefined);
        await doc.save();
      }
    }
    await b.save();
    res.json({ success: true, data: toApp(b) });
  } catch (error) {
    console.error("Update wedding booking error:", error.message);
    res.status(500).json({ success: false, message: "Could not update the booking." });
  }
});

export default router;
