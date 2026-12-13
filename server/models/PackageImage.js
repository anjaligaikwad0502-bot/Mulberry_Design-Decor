import mongoose from "mongoose";

const packageImageSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
    sourceKey: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 500 },
    packageCode: { type: String, enum: ["all", "p1", "p2", "p3", "p4"], default: "all", index: true },
    tier: { type: String, enum: ["all", "Premium", "Elite", "Royal"], default: "all", index: true },
    functionId: {
      type: String,
      enum: [
        "hm", "se", "sangeet", "engagement", "vidhi", "reception", "vcr",
        "simant-pujan", "haldi", "mehndi", "roka", "after-party", "varmala", "mangalashtak"
      ],
      required: true,
      index: true,
    },
    galleryPart: { type: String, enum: ["package", "customize"], default: "package", index: true },
    category: { type: String, enum: ["inclusion", "customization"], default: "customization", index: true },
    price: { type: Number, min: 0, default: 0 },
    active: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, min: 0, default: 0 },
    contentType: { type: String, required: true },
    originalFilename: { type: String, default: "" },
    sourceFolder: { type: String, default: "" },
  },
  { timestamps: true, versionKey: false }
);

packageImageSchema.index({ galleryPart: 1, packageCode: 1, tier: 1, functionId: 1, category: 1, active: 1, displayOrder: 1 });

const PackageImage = mongoose.models.PackageImage || mongoose.model("PackageImage", packageImageSchema);

export default PackageImage;
