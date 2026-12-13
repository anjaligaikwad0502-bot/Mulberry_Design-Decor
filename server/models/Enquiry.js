import mongoose from "mongoose";

// NOTE: replaces the earlier Enquiry model. Old documents still load (strict: false).
const enquirySchema = new mongoose.Schema(
  {
    appId: { type: String, unique: true, sparse: true },   // ENQ-1001 ...
    ownerPhone: { type: String, index: true },              // legacy: phone-OTP owner (old enquiries)
    ownerId: { type: String, index: true },                 // client account id (current owner)
    ownerEmail: String,                                     // that account's email
    status: { type: String, default: "New", index: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} }, // the full enquiry the website uses

    // Searchable copies of a few fields
    clientName: String,
    phone: String,
    email: String,
    eventDate: String,
    culture: String,
  },
  { timestamps: true, strict: false }
);

export default mongoose.model("Enquiry", enquirySchema);
