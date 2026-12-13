import express from "express";
import ClientDraft from "../models/ClientDraft.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
const TYPES = new Set(["package", "custom"]);

router.use(requireAuth("client"));
router.use((req, res, next) =>
  req.user.id
    ? next()
    : res.status(401).json({ success: false, message: "Please sign in again." })
);

router.get("/", async (req, res) => {
  try {
    const records = await ClientDraft.find({ ownerId: req.user.id })
      .select("type data updatedAt")
      .lean();
    const data = { package: null, custom: null };
    for (const record of records) {
      data[record.type] = {
        data: record.data,
        updatedAt: record.updatedAt,
      };
    }
    return res.json({ success: true, data });
  } catch (error) {
    console.error("Load client drafts error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load saved drafts." });
  }
});

router.put("/:type", async (req, res) => {
  const { type } = req.params;
  const data = req.body?.data;
  if (!TYPES.has(type)) {
    return res.status(400).json({ success: false, message: "Draft type is invalid." });
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return res.status(400).json({ success: false, message: "Draft data must be an object." });
  }
  if (Buffer.byteLength(JSON.stringify(data), "utf8") > 900_000) {
    return res.status(413).json({ success: false, message: "Draft is too large to save." });
  }

  try {
    const record = await ClientDraft.findOneAndUpdate(
      { ownerId: req.user.id, type },
      { $set: { data } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )
      .select("type data updatedAt")
      .lean();
    return res.json({
      success: true,
      data: { type: record.type, data: record.data, updatedAt: record.updatedAt },
    });
  } catch (error) {
    console.error("Save client draft error:", error.message);
    return res.status(500).json({ success: false, message: "Could not save this draft." });
  }
});

router.delete("/:type", async (req, res) => {
  const { type } = req.params;
  if (!TYPES.has(type)) {
    return res.status(400).json({ success: false, message: "Draft type is invalid." });
  }
  try {
    await ClientDraft.deleteOne({ ownerId: req.user.id, type });
    return res.json({ success: true });
  } catch (error) {
    console.error("Delete client draft error:", error.message);
    return res.status(500).json({ success: false, message: "Could not delete this draft." });
  }
});

export default router;
