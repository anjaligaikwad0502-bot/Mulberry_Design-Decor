// Usage (from the server folder):  npm run create-staff -- <username> <password>
// Creates a Mulberry staff login, or resets the password if the username exists.
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";

const [username, password] = process.argv.slice(2);

if (!username || !password || password.length < 10) {
  console.error("Usage: npm run create-staff -- <username> <password (min 10 characters)>");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
const passwordHash = await bcrypt.hash(password, 12);

await User.findOneAndUpdate(
  { username: username.toLowerCase() },
  { $set: { passwordHash, active: true, role: "staff" } },
  { upsert: true }
);

console.log(`Staff login ready: ${username.toLowerCase()}`);
await mongoose.disconnect();
