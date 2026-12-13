import mongoose from "mongoose";

const quotePdfSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
    ownerId: { type: String, default: null, index: true },
    enquiryId: { type: String, default: null, index: true },
    quoteHash: { type: String, required: true, index: true },
  },
  { timestamps: true, versionKey: false }
);

const QuotePdf = mongoose.models.QuotePdf || mongoose.model("QuotePdf", quotePdfSchema);

export default QuotePdf;
