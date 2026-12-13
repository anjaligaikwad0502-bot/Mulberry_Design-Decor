import express from "express";
import multer from "multer";
import path from "node:path";
import PackageImage from "../models/PackageImage.js";
import { requireAuth } from "../middleware/auth.js";
import { deleteGridFile, isValidGridId, storeGridFile, streamGridFile, toGridObjectId } from "../services/gridFs.js";
import { packageImageView } from "../services/packageQuote.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});
const functionIds = new Set([
  "hm", "se", "sangeet", "engagement", "vidhi", "reception", "vcr",
  "simant-pujan", "haldi", "mehndi", "roka", "after-party", "varmala", "mangalashtak"
]);
const packageCodes = new Set(["all", "p1", "p2", "p3", "p4"]);
const tiers = new Set(["all", "Premium", "Elite", "Royal"]);
const categories = new Set(["inclusion", "customization"]);
const galleryParts = new Set(["package", "customize"]);

function metadataFrom(body, current = {}) {
  const result = {
    title: body.title === undefined ? String(current.title || "").trim() : String(body.title).trim(),
    description: body.description === undefined ? String(current.description || "").trim() : String(body.description).trim(),
    packageCode: body.packageCode === undefined ? current.packageCode : String(body.packageCode),
    tier: body.tier === undefined ? current.tier : String(body.tier),
    functionId: body.functionId === undefined ? current.functionId : String(body.functionId),
    galleryPart: body.galleryPart === undefined ? (current.galleryPart || "package") : String(body.galleryPart),
    category: body.category === undefined ? current.category : String(body.category),
    price: body.price === undefined ? current.price : Number(body.price),
    displayOrder: body.displayOrder === undefined ? current.displayOrder : Number(body.displayOrder),
    active: body.active === undefined ? current.active !== false : body.active === true || body.active === "true",
  };
  if (!result.title || result.title.length > 120) throw new Error("Image title is required and must be 120 characters or fewer.");
  if (result.description.length > 500) throw new Error("Description must be 500 characters or fewer.");
  if (!packageCodes.has(result.packageCode) || !tiers.has(result.tier) || !functionIds.has(result.functionId) || !categories.has(result.category) || !galleryParts.has(result.galleryPart)) {
    throw new Error("Choose a valid gallery part, package, tier, function, and image category.");
  }
  if (!Number.isFinite(result.price) || result.price < 0 || result.price > 50000000) throw new Error("Price must be a non-negative amount.");
  if (result.category === "inclusion" && result.price !== 0) throw new Error("Included package images cannot have an upgrade price.");
  if (!Number.isInteger(result.displayOrder) || result.displayOrder < 0 || result.displayOrder > 10000) {
    throw new Error("Display order must be a whole number from 0 to 10000.");
  }
  return result;
}

function uploadFile(req, res, next) {
  upload.single("image")(req, res, (error) => {
    if (error) return res.status(400).json({ success: false, message: error.message });
    next();
  });
}

const fileContentType = (file) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.mimetype)) return file.mimetype;
  if ([".jpg", ".jpeg"].includes(ext)) return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  return null;
};

router.get("/", async (req, res) => {
  try {
    const filter = { active: true };
    const galleryPart = req.query.galleryPart === "customize" ? "customize" : "package";
    filter.galleryPart = galleryPart === "package" ? { $in: ["package", null] } : "customize";
    if (galleryPart === "package") {
      filter.packageCode = req.query.packageCode
        ? { $in: ["all", String(req.query.packageCode)] }
        : "all";
      filter.tier = req.query.tier
        ? { $in: ["all", String(req.query.tier)] }
        : "all";
    }
    if (req.query.functionId) {
      const requested = String(req.query.functionId);
      filter.functionId = { $in: requested === "sangeet" || requested === "engagement" ? [requested, "se"] : [requested] };
    }
    const images = await PackageImage.find(filter).sort({ displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: images.map(packageImageView) });
  } catch (error) {
    console.error("List package images error:", error.message);
    res.status(500).json({ success: false, message: "Could not load package images." });
  }
});

router.get("/admin", requireAuth("staff"), async (_req, res) => {
  try {
    const images = await PackageImage.find().sort({ functionId: 1, displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: images.map(packageImageView) });
  } catch (error) {
    console.error("List admin package images error:", error.message);
    res.status(500).json({ success: false, message: "Could not load image management data." });
  }
});

router.get("/admin/:id/file", requireAuth("staff"), async (req, res) => {
  if (!isValidGridId(req.params.id)) return res.status(404).json({ success: false, message: "Image not found." });
  try {
    const image = await PackageImage.findById(req.params.id);
    if (!image) return res.status(404).json({ success: false, message: "Image not found." });
    const found = await streamGridFile(image.fileId, res, image.originalFilename || image.title);
    if (!found && !res.headersSent) return res.status(404).json({ success: false, message: "Image file not found." });
  } catch (error) {
    console.error("Read admin package image error:", error.message);
    if (!res.headersSent) res.status(500).json({ success: false, message: "Could not read the image." });
  }
});

router.get("/:id/file", async (req, res) => {
  if (!isValidGridId(req.params.id)) return res.status(404).json({ success: false, message: "Image not found." });
  try {
    const image = await PackageImage.findOne({ _id: req.params.id, active: true });
    if (!image) return res.status(404).json({ success: false, message: "Image not found." });
    const found = await streamGridFile(image.fileId, res, image.originalFilename || image.title);
    if (!found && !res.headersSent) return res.status(404).json({ success: false, message: "Image file not found." });
  } catch (error) {
    console.error("Read package image error:", error.message);
    if (!res.headersSent) res.status(500).json({ success: false, message: "Could not read the image." });
  }
});

router.post("/", requireAuth("staff"), uploadFile, async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: "Choose an image to upload." });
  const contentType = fileContentType(req.file);
  if (!contentType) return res.status(415).json({ success: false, message: "Upload a JPEG, PNG, WebP, or AVIF image." });
  let fileId;
  try {
    let metadata;
    try {
      metadata = metadataFrom(req.body);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
    fileId = await storeGridFile(req.file.buffer, req.file.originalname, contentType, { title: metadata.title });
    const image = await PackageImage.create({
      ...metadata,
      fileId,
      contentType,
      originalFilename: req.file.originalname.slice(0, 240),
    });
    res.status(201).json({ success: true, data: packageImageView(image.toObject()) });
  } catch (error) {
    if (fileId) await deleteGridFile(fileId).catch((cleanupError) => console.error("Image upload cleanup failed:", cleanupError.message));
    if (error.message && /required|characters|Choose a valid|Price|Included|Display order/.test(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Upload package image error:", error.message);
    res.status(500).json({ success: false, message: "Could not save the image." });
  }
});

router.patch("/:id", requireAuth("staff"), async (req, res) => {
  if (!isValidGridId(req.params.id)) return res.status(404).json({ success: false, message: "Image not found." });
  try {
    const image = await PackageImage.findById(req.params.id);
    if (!image) return res.status(404).json({ success: false, message: "Image not found." });
    const metadata = metadataFrom(req.body, image.toObject());
    Object.assign(image, metadata);
    await image.save();
    res.json({ success: true, data: packageImageView(image.toObject()) });
  } catch (error) {
    if (error.message && /required|characters|Choose a valid|Price|Included|Display order/.test(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Update package image error:", error.message);
    res.status(500).json({ success: false, message: "Could not update the image." });
  }
});

router.delete("/:id", requireAuth("staff"), async (req, res) => {
  if (!isValidGridId(req.params.id)) return res.status(404).json({ success: false, message: "Image not found." });
  try {
    const image = await PackageImage.findById(req.params.id);
    if (!image) return res.status(404).json({ success: false, message: "Image not found." });
    await deleteGridFile(image.fileId);
    await image.deleteOne();
    res.json({ success: true });
  } catch (error) {
    console.error("Delete package image error:", error.message);
    res.status(500).json({ success: false, message: "Could not delete the image." });
  }
});

export default router;
