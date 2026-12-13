import mongoose from "mongoose";
import Counter from "./Counter.js";

const weddingBookingSchema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true },
    enquiryId: { type: String, required: true, index: true },
    activeKey: { type: String, default: undefined },
    ownerPhone: { type: String, default: undefined },
    clientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    email: { type: String, default: undefined },
    eventDate: { type: String, required: true },
    culture: { type: String, default: undefined },
    kind: { type: String, enum: ["package", "custom"], required: true },
    tier: { type: String, default: undefined },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    quote: {
      amount: { type: Number, required: true, min: 0 },
      basis: { type: String, required: true },
    },
    status: {
      type: String,
      enum: ["Confirmed", "Completed", "Cancelled"],
      default: "Confirmed",
      index: true,
    },
    confirmedBy: { type: String, required: true },
    confirmedAt: { type: Date, default: Date.now },
    cancelledBy: { type: String, default: undefined },
    cancelledAt: { type: Date, default: undefined },
  },
  { timestamps: true }
);

weddingBookingSchema.index(
  { activeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { activeKey: { $type: "string" } },
  }
);

weddingBookingSchema.index({ confirmedAt: -1 });

const WeddingBooking =
  mongoose.models.WeddingBooking ||
  mongoose.model("WeddingBooking", weddingBookingSchema);

export async function nextWeddingBookingId() {
  const counter = await Counter.findOneAndUpdate(
    { _id: "weddingBooking" },
    [{ $set: { seq: { $add: [{ $ifNull: ["$seq", 1000] }, 1] } } }],
    { new: true, upsert: true }
  );
  return `WED-${counter.seq}`;
}

export default WeddingBooking;
