import mongoose from "mongoose";

const clientAccountSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    passwordHash: { type: String, required: true },
    active: { type: Boolean, default: true },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: undefined },
    lastLoginAt: { type: Date, default: undefined },
  },
  { timestamps: true }
);

const ClientAccount =
  mongoose.models.ClientAccount ||
  mongoose.model("ClientAccount", clientAccountSchema);

export default ClientAccount;
