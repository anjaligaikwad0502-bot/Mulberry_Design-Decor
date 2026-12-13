import express from "express";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Config from "../models/Config.js";
import { nextBookingId } from "../models/Counter.js";
import { requireAuth } from "../middleware/auth.js";
import { normalizePhone } from "../utils/phone.js";
import { sendBookingConfirmation, whatsappEnabled } from "../services/whatsappService.js";
import {
  addDays,
  cleanSettings,
  isDate,
  istNow,
  slotsForDate,
} from "../services/availability.js";

const router = express.Router();
router.use(requireAuth());
// A client token must belong to an account (old phone-OTP tokens are signed out).
router.use((req, res, next) =>
  req.user.role === "client" && !req.user.id
    ? res.status(401).json({ success: false, message: "Please sign in again." })
    : next()
);

const MODE_TEXT = { Visit: "At our studio", Call: "Phone call", Video: "Video call" };
const longDate = (d) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const time12 = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const MAX_ACTIVE_PER_CLIENT = 3;

async function loadSettings() {
  const c = await Config.findById("main");
  return c?.avail || null; // null = the team has not set availability yet
}

const toApp = (b) => ({
  id: String(b._id),
  ref: b.ref,
  name: b.name,
  phone: b.phone,
  date: b.date,
  time: b.time,
  mode: b.mode,
  note: b.note,
  status: b.status,
  createdAt: b.createdAt,
  whatsapp: b.notify?.whatsapp || null,
});

// Availability settings (everyone reads, staff change)
router.get("/settings", async (_req, res) => {
  try {
    res.json({ success: true, settings: await loadSettings() });
  } catch {
    res.status(500).json({ success: false, message: "Could not load settings." });
  }
});

router.put("/settings", requireAuth("staff"), async (req, res) => {
  try {
    const avail = cleanSettings(req.body);
    await Config.findByIdAndUpdate("main", { $set: { avail } }, { upsert: true });
    res.json({ success: true, settings: avail });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Which days in a month still have free slots
router.get("/availability", async (req, res) => {
  try {
    const now = istNow();
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || "") ? req.query.month : now.date.slice(0, 7);
    const s = await loadSettings();
    if (!s) return res.json({ success: true, configured: false, today: now.date, month, maxAdvanceDays: 0, days: {} });

    const first = `${month}-01`;
    const last = `${month}-31`; // string compare, works for every month
    const booked = await Booking.find({ date: { $gte: first, $lte: last }, status: "Booked" }, "date time");
    const taken = {};
    booked.forEach((b) => (taken[`${b.date} ${b.time}`] = true));

    const days = {};
    for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) {
      const slots = slotsForDate(d, s, now);
      if (slots.length) days[d] = slots.filter((t) => !taken[`${d} ${t}`]).length;
    }
    res.json({ success: true, configured: true, today: now.date, month, maxAdvanceDays: s.maxAdvanceDays, days });
  } catch (error) {
    console.error("Availability error:", error.message);
    res.status(500).json({ success: false, message: "Could not load availability." });
  }
});

// Slots for one date
router.get("/slots", async (req, res) => {
  try {
    const date = String(req.query.date || "");
    if (!isDate(date)) return res.status(400).json({ success: false, message: "Invalid date." });
    const s = await loadSettings();
    if (!s) return res.json({ success: true, date, slots: [] });
    const all = slotsForDate(date, s);
    const booked = await Booking.find({ date, status: "Booked" }, "time");
    const taken = new Set(booked.map((b) => b.time));
    res.json({ success: true, date, slots: all.map((time) => ({ time, free: !taken.has(time) })) });
  } catch {
    res.status(500).json({ success: false, message: "Could not load slots." });
  }
});

// Book a consultation
router.post("/", async (req, res) => {
  try {
    const { date, time, mode, note } = req.body || {};
    const name = String(req.body?.name || "").trim().slice(0, 80);
    if (!name) return res.status(400).json({ success: false, message: "Please enter your name." });

    const rawPhone = String(req.body?.phone || "").trim();
    let digits = rawPhone.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length !== 10) {
      return res.status(400).json({ success: false, message: "Mobile number must be exactly 10 digits." });
    }
    const contactPhone = normalizePhone(rawPhone) || rawPhone;
    const isClient = req.user.role === "client";
    const ownerId = isClient ? req.user.id : null;

    const s = await loadSettings();
    if (!s) {
      return res.status(400).json({ success: false, message: "Consultation booking is not open yet. Please contact Mulberry." });
    }
    if (!isDate(date) || !slotsForDate(date, s).includes(time)) {
      return res.status(400).json({ success: false, message: "That time is not available. Please pick another." });
    }

    const now = istNow();
    const active = isClient ? await Booking.countDocuments({ ownerId, status: "Booked", date: { $gte: now.date } }) : 0;
    if (isClient && active >= MAX_ACTIVE_PER_CLIENT) {
      return res.status(400).json({
        success: false,
        message: `You already have ${MAX_ACTIVE_PER_CLIENT} upcoming consultations. Cancel one to book another.`,
      });
    }

    const taken = await Booking.exists({ date, time, status: "Booked" });
    if (taken) {
      return res.status(409).json({ success: false, message: "Sorry, that slot was just taken. Please pick another time." });
    }

    try {
      const b = await Booking.create({
        ref: await nextBookingId(),
        slotKey: `${date} ${time}`,
        ownerId,
        ownerEmail: isClient ? req.user.email : undefined,
        name,
        phone: contactPhone,
        date,
        time,
        mode: ["Visit", "Call", "Video"].includes(mode) ? mode : "Visit",
        note: String(note || "").slice(0, 300),
      });
      // Confirmation WhatsApp to the client's number (runs in the background)
      const mark = (whatsapp) =>
        Booking.updateOne({ _id: b._id }, { $set: { notify: { whatsapp, at: new Date() } } }).catch(() => {});
      sendBookingConfirmation({
        phone: contactPhone,
        name,
        date: longDate(date),
        time: time12(time),
        mode: MODE_TEXT[b.mode] || b.mode,
        ref: b.ref,
      })
        .then(mark)
        .catch((error) => {
          console.error("WhatsApp error:", error.message);
          mark("failed");
        });

      res.status(201).json({ success: true, data: { ...toApp(b), whatsapp: whatsappEnabled() ? "pending" : null } });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern && error.keyPattern.slotKey) {
        return res.status(409).json({ success: false, message: "Sorry, that slot was just taken. Please pick another time." });
      }
      throw error;
    }
  } catch (error) {
    console.error("Create booking error:", error.message, error.keyPattern || "");
    res.status(500).json({ success: false, message: "Could not book the consultation." });
  }
});

// List: staff = all, client = own
router.get("/", async (req, res) => {
  try {
    const filter = req.user.role === "staff" ? {} : { ownerId: req.user.id };
    const docs = await Booking.find(filter).sort({ date: 1, time: 1 }).limit(1000);
    res.json({ success: true, today: istNow().date, data: docs.map(toApp) });
  } catch {
    res.status(500).json({ success: false, message: "Could not load bookings." });
  }
});

// Cancel (client: own, future) or Cancel / Complete (staff)
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const b = await Booking.findById(req.params.id);
    const staff = req.user.role === "staff";
    if (!b || (!staff && (!b.ownerId || b.ownerId !== req.user.id))) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const status = req.body?.status;
    if (!["Cancelled", "Completed"].includes(status) || b.status !== "Booked") {
      return res.status(400).json({ success: false, message: "That change is not possible." });
    }
    if (status === "Completed" && !staff) {
      return res.status(403).json({ success: false, message: "Not allowed." });
    }

    b.status = status;
    b.slotKey = undefined; // frees the slot for someone else
    b.cancelledBy = status === "Cancelled" ? (staff ? "staff" : "client") : undefined;
    await b.save();
    res.json({ success: true, data: toApp(b) });
  } catch {
    res.status(500).json({ success: false, message: "Could not update the booking." });
  }
});

export default router;
