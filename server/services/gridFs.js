import mongoose from "mongoose";
import { Readable } from "node:stream";

const BUCKET_NAME = "packageGallery";

function getBucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected.");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

export function storeGridFile(buffer, filename, contentType, metadata = {}) {
  return new Promise((resolve, reject) => {
    const upload = getBucket().openUploadStream(filename, {
      contentType,
      metadata,
    });
    upload.once("error", reject);
    upload.once("finish", () => resolve(upload.id));
    Readable.from([buffer]).pipe(upload);
  });
}

export async function deleteGridFile(fileId) {
  await getBucket().delete(fileId);
}

export async function streamGridFile(fileId, response, filename, { privateCache = false, attachment = false } = {}) {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected.");
  const file = await db.collection(`${BUCKET_NAME}.files`).findOne({ _id: fileId });
  if (!file) return false;

  response.setHeader("Content-Type", file.contentType || "application/octet-stream");
  response.setHeader("Content-Length", file.length);
  response.setHeader("Content-Disposition", `${attachment ? "attachment" : "inline"}; filename="${String(filename || file.filename).replace(/["\r\n]/g, "")}"`);
  response.setHeader("Cache-Control", privateCache ? "private, no-store" : "public, max-age=3600");
  const download = getBucket().openDownloadStream(fileId);
  download.once("error", (error) => {
    if (!response.headersSent) response.status(500).json({ success: false, message: "Could not read the stored file." });
    else response.destroy(error);
  });
  download.pipe(response);
  return true;
}

export const isValidGridId = (value) => mongoose.isValidObjectId(value);
export const toGridObjectId = (value) => new mongoose.Types.ObjectId(value);
