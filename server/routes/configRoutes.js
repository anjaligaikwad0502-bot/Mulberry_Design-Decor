import express from "express";
import Config from "../models/Config.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// Any logged-in user reads the shared price list and venues.
router.get("/", requireAuth(), async (_req, res) => {
  try {
    const c = await Config.findById("main");
    res.json({ success: true, T: c?.T ?? null, V: c?.V ?? null });
  } catch (error) {
    res.status(500).json({ success: false, message: "Could not load settings." });
  }
});

// Only Mulberry staff change them.
router.put("/", requireAuth("staff"), async (req, res) => {
  try {
    const { T, V } = req.body || {};
    if (!Array.isArray(T) || !Array.isArray(V)) {
      return res.status(400).json({ success: false, message: "Invalid settings." });
    }
    await Config.findByIdAndUpdate("main", { $set: { T, V } }, { upsert: true });
    res.json({ success: true });
  } catch (error) {
    console.error("Save config error:", error.message);
    res.status(500).json({ success: false, message: "Could not save settings." });
  }
});

export default router;
