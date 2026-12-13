import mongoose from "mongoose";

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String },
    seq: { type: Number, required: true },
  },
  { versionKey: false }
);

const Counter =
  mongoose.models.Counter || mongoose.model("Counter", counterSchema);

async function nextId(key, prefix) {
  const counter = await Counter.findOneAndUpdate(
    { _id: key },
    [{ $set: { seq: { $add: [{ $ifNull: ["$seq", 1000] }, 1] } } }],
    { new: true, upsert: true }
  );
  return `${prefix}-${counter.seq}`;
}

export const nextBookingId = () => nextId("booking", "BOOK");
export const nextEnquiryId = () => nextId("enquiry", "ENQ");

export default Counter;
