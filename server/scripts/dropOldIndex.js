// One-time fix. Usage (from the server folder):  node scripts/dropOldIndex.js
// Removes the leftover unique index "ref_1" that the first Enquiry model created.
import "dotenv/config";
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI);
const col = mongoose.connection.collection("enquiries");

const before = await col.indexes();
console.log("Indexes before:", before.map((i) => i.name).join(", "));

for (const idx of before) {
  // keep _id_ and appId_1 (used by the new model); drop old unique indexes
  if (idx.unique && idx.name !== "_id_" && idx.name !== "appId_1") {
    await col.dropIndex(idx.name);
    console.log("Dropped old unique index:", idx.name);
  }
}

const after = await col.indexes();
console.log("Indexes now:", after.map((i) => i.name).join(", "));
await mongoose.disconnect();
