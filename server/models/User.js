import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 80,
    },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["staff"], default: "staff" },
    active: { type: Boolean, default: true },
    authVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: undefined },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
