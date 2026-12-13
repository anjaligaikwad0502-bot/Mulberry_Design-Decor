
import express from "express";
import { Readable } from "stream";
import {
  getWeddingFolderContents,
  getWeddingPhotoImage,
  getWeddingPhotoThumbnail,
} from "../services/googleDriveService.js";

const router = express.Router();
const hiddenDrivePhotoIds = new Set(["1w7xIlFrt8ZFpoi3dWAufCpKCw4wNNmyg"]);

// Get all wedding photos
router.get("/", async (_req, res) => {
  try {
    const files = await getWeddingFolderContents();
    const visibleFiles = files.filter((file) => !hiddenDrivePhotoIds.has(String(file.id)));

    res.json({
      success: true,
      count: visibleFiles.length,
      photos: visibleFiles,
    });
  } catch (error) {
    console.error("Google Drive error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch Wedding folder contents",
    });
  }
});

// Serve a resized thumbnail; do not fall back to downloading a full-size original.
router.get("/:id/thumb", async (req, res) => {
  const size = Math.min(Math.max(parseInt(req.query.s, 10) || 640, 100), 1600);

  try {
    const { body, mimeType } = await getWeddingPhotoThumbnail(req.params.id, size);

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
    Readable.fromWeb(body).on("error", () => res.destroy()).pipe(res);
  } catch (thumbError) {
    console.error("Thumbnail error:", thumbError.message);
    res.status(502).json({ success: false, message: "Wedding photo thumbnail is unavailable" });
  }
});

// Get an original image from Google Drive
router.get("/:id/image", async (req, res) => {
  try {
    const { stream, mimeType } = await getWeddingPhotoImage(
      req.params.id
    );

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "private, max-age=3600");

    stream.on("error", (error) => {
      console.error("Image streaming error:", error.message);
      res.destroy(error);
    });

    stream.pipe(res);
  } catch (error) {
    console.error("Image error:", error.message);

    res.status(404).json({
      success: false,
      message: "Wedding image not found",
    });
  }
});

export default router;

