import mongoose from "mongoose";

const configSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "main" },
    T: { type: mongoose.Schema.Types.Mixed, default: null },
    V: { type: mongoose.Schema.Types.Mixed, default: null },
    avail: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { versionKey: false }
);

const Config = mongoose.models.Config || mongoose.model("Config", configSchema);

export default Config;
