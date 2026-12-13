import mongoose from "mongoose";

const clientDraftSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },
    type: { type: String, required: true, enum: ["package", "custom"] },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

clientDraftSchema.index({ ownerId: 1, type: 1 }, { unique: true });

const ClientDraft =
  mongoose.models.ClientDraft ||
  mongoose.model("ClientDraft", clientDraftSchema);

export default ClientDraft;
