import crypto from "node:crypto";
import mongoose from "mongoose";
import PackageImage from "../models/PackageImage.js";
import { buildPackage } from "./packages.js";

const imageId = (value) => String(value || "");
const normalizeIds = (value, label) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 100) {
    throw new Error(`${label} must contain no more than 100 image IDs.`);
  }
  const ids = [...new Set(value.map(imageId))];
  if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new Error(`${label} must contain valid image IDs.`);
  return ids;
};

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export const hashQuote = (value) =>
  crypto.createHash("sha256").update(stableStringify(value)).digest("hex");

const clientDetails = (details = {}) => ({
  name: String(details.name || "").trim().slice(0, 80),
  phone: String(details.phone || "").trim().slice(0, 30),
  date: String(details.date || "").trim().slice(0, 30),
  culture: String(details.culture || "").trim().slice(0, 80),
});

export const packageQuoteFingerprint = (built, details) =>
  hashQuote({
    kind: "package",
    ...built.canonicalSelection,
    ...built.canonicalIds,
    client: clientDetails(details),
    quote: built.quote,
    selectedImages: built.selectedImages,
    upgrades: built.upgrades,
  });

export const customQuoteFingerprint = (data) =>
  hashQuote({
    kind: "custom",
    client: clientDetails(data),
    culture: String(data.culture || "").trim().slice(0, 80),
    functions: Array.isArray(data.fns) ? data.fns.map((fn) => String(fn).slice(0, 80)) : [],
    requirements: data.req && typeof data.req === "object" ? data.req : {},
    cart: Array.isArray(data.cart) ? data.cart : [],
    quote: data.quote && typeof data.quote === "object" ? data.quote : {},
  });

const isFunctionIncluded = (imageFunction, packageIds) =>
  packageIds.includes(imageFunction) ||
  (imageFunction === "se" && (packageIds.includes("sangeet") || packageIds.includes("engagement")));

const imageMatchesPackage = (image, pkg) =>
  (image.packageCode === "all" || image.packageCode === pkg.comboId) &&
  (image.tier === "all" || image.tier === pkg.tier) &&
  isFunctionIncluded(image.functionId, pkg.ids);

export async function buildPackageQuote(selection, selectedImageIds = [], upgradeImageIds = []) {
  const pkg = buildPackage(selection);
  if (!pkg) return null;

  const selectedIds = normalizeIds(selectedImageIds, "Selected images");
  const upgradeIds = normalizeIds(upgradeImageIds, "Cart upgrades");
  const allIds = [...new Set([...selectedIds, ...upgradeIds])];
  const images = allIds.length
    ? await PackageImage.find({ _id: { $in: allIds }, active: true }).lean()
    : [];
  const byId = new Map(images.map((image) => [String(image._id), image]));
  if (images.length !== allIds.length) throw new Error("One or more selected gallery images are no longer available.");
  if (images.some((image) => !imageMatchesPackage(image, pkg))) {
    throw new Error("A selected image does not belong to this package, tier, or function.");
  }
  if (upgradeIds.some((id) => byId.get(id)?.category !== "customization")) {
    throw new Error("Only customization gallery images can be added as upgrades.");
  }

  const selectedImages = selectedIds.map((id) => {
    const image = byId.get(id);
    return {
      id,
      title: image.title,
      functionId: image.functionId,
    };
  });
  const upgrades = upgradeIds.map((id) => {
    const image = byId.get(id);
    return {
      id,
      title: image.title,
      functionId: image.functionId,
      price: image.price,
    };
  });
  const upgradeTotal = upgrades.reduce((sum, item) => sum + item.price, 0);
  const total = pkg.price + upgradeTotal;
  const canonicalSelection = {
    tier: pkg.tier,
    mode: pkg.mode,
    comboId: pkg.comboId,
    se: pkg.se,
    indiv: pkg.mode === "individual" ? pkg.ids : [],
  };
  const canonicalIds = {
    selectedImageIds: selectedIds.slice().sort(),
    upgradeImageIds: upgradeIds.slice().sort(),
  };

  return {
    pkg,
    selectedImages,
    upgrades,
    quote: {
      packagePrice: pkg.price,
      upgradeTotal,
      total,
      currency: "INR",
    },
    canonicalSelection,
    canonicalIds,
    quoteHash: hashQuote({ kind: "package", ...canonicalSelection, ...canonicalIds }),
  };
}

export const imageIdIsValidForPackage = (image, pkg) => imageMatchesPackage(image, pkg);

export async function normalizeCustomGallery(data, { allowAdjustments = true } = {}) {
  const cart = Array.isArray(data.cart) ? data.cart : [];
  const requirements = Object.values(data.req && typeof data.req === "object" ? data.req : {});
  const selectionIds = requirements.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    return [item.final, ...(Array.isArray(item.sel) ? item.sel : [])]
      .filter((value) => typeof value === "string" && value.startsWith("mongo:"))
      .map((value) => value.slice(6));
  });
    const cartIds = cart.filter((item) => item && item.k === "g").map((item) => String(item.id || ""));

  // Collect and validate extraItems from requirements
  const extraItemsLines = [];
  const fns = Array.isArray(data.fns) ? data.fns : [];
  fns.forEach(f => {
    const r = data.req && data.req[f];
    if (r && Array.isArray(r.extraItems)) {
      r.extraItems.forEach((it, idx) => {
        if (it.name || it.amount) {
          extraItemsLines.push({
            k: 'ei',
            fn: f,
            idx,
            label: String(it.name || 'Additional requirement').slice(0, 120),
            note: f + ' · Extra requirement',
            qty: 1,
            unit: Math.max(0, Number(it.amount) || 0),
            amt: Math.max(0, Number(it.amount) || 0)
          });
        }
      });
    }
  });

  const allIds = [...new Set([...selectionIds, ...cartIds])];

  if (allIds.some((id) => !mongoose.isValidObjectId(id))) throw new Error("Selected gallery images must have valid image IDs.");
  if (!allIds.length) return { ...data, cart, galleryImages: [] };

  const images = await PackageImage.find({ _id: { $in: allIds }, active: true }).lean();
  const byId = new Map(images.map((image) => [String(image._id), image]));
  if (images.length !== allIds.length) throw new Error("One or more selected gallery images are no longer available.");
  if (images.some((image) => (image.galleryPart || "package") !== "customize")) {
    throw new Error("A selected image does not belong to the Customize gallery.");
  }
  if (cartIds.some((id) => byId.get(id)?.category !== "customization")) {
    throw new Error("Only customization gallery images can be added to the cart.");
  }

  const normalizedCart = cart.map((item) => {
    if (!item || item.k !== "g") return item;
    const image = byId.get(String(item.id));
    const quantity = Number(item.qty ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new Error("Gallery upgrade quantity must be a whole number from 1 to 100.");
    }
    return {
      ...item,
      id: String(image._id),
      ph: `mongo:${image._id}`,
      title: image.title,
      fn: image.functionId,
      price: image.price,
      qty: quantity,
    };
  });
  const galleryCartItems = normalizedCart.filter((item) => item && item.k === "g");
  if (new Set(galleryCartItems.map((item) => item.id)).size !== galleryCartItems.length) {
    throw new Error("A gallery upgrade can only appear once in the customization cart.");
  }
  const galleryImages = [...new Set([...selectionIds, ...cartIds])].map((id) => {
    const image = byId.get(id);
    return {
      id,
      title: image.title,
      functionId: image.functionId,
      category: image.category,
      price: image.price,
    };
  });
  let quote = data.quote;
  if (quote && typeof quote === "object" && (Array.isArray(quote.lines) || galleryCartItems.length)) {
    const upgradeById = new Map(normalizedCart.filter((item) => item && item.k === "g").map((item) => [item.id, item]));
        const quotedUpgradeIds = new Set();
    const lines = (Array.isArray(quote.lines) ? quote.lines : [])
      .filter(line => line && line.k !== 'ei') // Remove existing ei lines to replace with validated ones
      .map((line) => {
      if (!line || line.k !== "g") return line;

      const item = upgradeById.get(String(line.id || ""));
      if (!item) throw new Error("A quoted gallery upgrade is not in the customization cart.");
      if (quotedUpgradeIds.has(item.id)) throw new Error("A quoted gallery upgrade can only appear once.");
      quotedUpgradeIds.add(item.id);
      return {
        ...line,
        id: item.id,
        title: item.title,
        fn: item.fn,
        price: item.price,
        qty: item.qty,
        label: item.title,
        note: `${item.fn} · optional gallery upgrade`,
        unit: item.price,
        amt: item.price * item.qty,
      };
    });
        for (const item of upgradeById.values()) {
      if (!quotedUpgradeIds.has(item.id)) {
        lines.push({
          ...item,
          label: item.title,
          note: `${item.fn} · optional gallery upgrade`,
          unit: item.price,
          amt: item.price * item.qty,
        });
      }
    }

    // Append validated extra items
    lines.push(...extraItemsLines);

    const sub = lines.reduce((sum, line) => sum + Math.max(0, Number(line?.amt) || 0), 0);

    const adjustment = allowAdjustments ? Number(data.adj) || 0 : 0;
    const discount = allowAdjustments && data.disc?.t === "%"
      ? sub * (Number(data.disc.v) || 0) / 100
      : allowAdjustments
        ? Number(data.disc?.v) || 0
        : 0;
    const base = Math.max(0, sub + adjustment - discount);
    const extra = base * 0.03;
    const gst = (base + extra) * 0.18;
    quote = { ...quote, lines, sub, disc: discount, base, extra, gst, total: base + extra + gst };
  }
  return { ...data, cart: normalizedCart, galleryImages, ...(quote ? { quote } : {}) };
}

export function packageImageView(image) {
  return {
    id: String(image._id),
    title: image.title,
    description: image.description || "",
    packageCode: image.packageCode,
    tier: image.tier,
    functionId: image.functionId,
    galleryPart: image.galleryPart || "package",
    category: image.category,
    price: image.price,
    active: image.active,
    displayOrder: image.displayOrder,
    contentType: image.contentType,
    originalFilename: image.originalFilename || "",
    sourceFolder: image.sourceFolder || "",
    createdAt: image.createdAt,
    updatedAt: image.updatedAt,
  };
}
