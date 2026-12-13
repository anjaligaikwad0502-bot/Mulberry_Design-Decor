import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import heicConvert from "heic-convert";
import mongoose from "mongoose";
import PackageImage from "../models/PackageImage.js";
import { connectDB } from "../config/db.js";
import { deleteGridFile, storeGridFile } from "../services/gridFs.js";

const functions = new Map([
  ["Haldi&Mehendi", { id: "hm", label: "Haldi & Mehendi" }],
  ["Reception", { id: "reception", label: "Reception" }],
  ["sangeet_OR_Engagement", { id: "se", label: "Sangeet / Engagement" }],
  ["Vidhi", { id: "vidhi", label: "Vidhi" }],
  ["Vidhi cum reception", { id: "vcr", label: "Vidhi cum Reception" }],
]);
const supported = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".heif"]);

async function prepareImage(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const buffer = await fs.readFile(filePath);
  if (extension === ".heic" || extension === ".heif") {
    const converted = await heicConvert({ buffer, format: "JPEG", quality: 0.9 });
    return { buffer: Buffer.from(converted), contentType: "image/jpeg" };
  }
  const contentType = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".avif": "image/avif",
  }[extension];
  return { buffer, contentType };
}

async function run() {
  const source = process.argv[2];
  if (!source) throw new Error("Pass the image folder path as the first argument.");
  const root = path.resolve(source);
  const entries = await fs.readdir(root, { withFileTypes: true });
  let imported = 0;
  let skipped = 0;

  await connectDB();
  try {
    for (const entry of entries.filter((item) => item.isDirectory())) {
      const mapping = functions.get(entry.name);
      if (!mapping) throw new Error(`Unmapped function folder: ${entry.name}`);
      const folderPath = path.join(root, entry.name);
      const files = (await fs.readdir(folderPath, { withFileTypes: true }))
        .filter((item) => item.isFile() && supported.has(path.extname(item.name).toLowerCase()))
        .map((item) => item.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

      let order = 0;
      for (const filename of files) {
        const absolutePath = path.join(folderPath, filename);
        const sourceKey = path.relative(root, absolutePath).split(path.sep).join("/");
        if (await PackageImage.exists({ sourceKey })) {
          skipped += 1;
          order += 1;
          continue;
        }

        const { buffer, contentType } = await prepareImage(absolutePath);
        const title = `${mapping.label} décor ${String(order + 1).padStart(2, "0")}`;
        const fileId = await storeGridFile(buffer, filename, contentType, { sourceKey, functionId: mapping.id });
        try {
          await PackageImage.create({
            fileId,
            sourceKey,
            title,
            packageCode: "all",
            tier: "all",
            functionId: mapping.id,
            category: "customization",
            price: 0,
            active: true,
            displayOrder: order,
            contentType,
            originalFilename: filename,
            sourceFolder: entry.name,
          });
        } catch (error) {
          await deleteGridFile(fileId).catch((cleanupError) => console.error("Could not clean up an incomplete image import:", cleanupError.message));
          throw error;
        }
        imported += 1;
        order += 1;
      }
    }
    console.log(`Package gallery import complete: ${imported} imported, ${skipped} already present.`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error("Package gallery import failed:", error.message);
  process.exitCode = 1;
});
