
import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import mongoose from "mongoose";
import photoRoutes from "./routes/photoRoutes.js";
import packageImageRoutes from "./routes/packageImageRoutes.js";
import packageQuoteRoutes from "./routes/packageQuoteRoutes.js";
import cors from "cors";
import helmet from "helmet";
import { connectDB } from "./config/db.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import configRoutes from "./routes/configRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import Booking from "./models/Booking.js";
import WeddingBooking from "./models/WeddingBooking.js";
import ClientAccount from "./models/ClientAccount.js";
import weddingBookingRoutes from "./routes/weddingBookingRoutes.js";
import draftRoutes from "./routes/draftRoutes.js";
import Counter from "./models/Counter.js";
import ClientDraft from "./models/ClientDraft.js";
import PackageImage from "./models/PackageImage.js";
import QuotePdf from "./models/QuotePdf.js";
import { startPhotoWarmup } from "./services/googleDriveService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Website folder = the folder that contains index.html and src/ (one level above /server)
const siteRoot = path.resolve(__dirname, "..");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET is missing or too short. Add a random value of 32+ characters to server/.env");
  process.exit(1);
}

const app = express();
app.set("trust proxy", 1); // correct visitor IPs behind Cloudflare / a hosting proxy (for rate limits)

// Middleware
app.use(
  helmet({
    contentSecurityPolicy: false, // the site loads Tailwind/React/Babel from CDNs
    crossOriginResourcePolicy: { policy: "cross-origin" }, // photos load from other origins
  })
);

// ALLOWED_ORIGINS="https://yourdomain.com,https://www.yourdomain.com" locks the API to your site.
// Not set = open (fine for local testing).
const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors(allowed.length ? { origin: allowed, exposedHeaders: ["X-PDF-Reference"] } : { exposedHeaders: ["X-PDF-Reference"] }));
app.use(express.json({ limit: "1mb" }));

// Health check API
app.get("/api/health", (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    ok: databaseConnected,
    service: "mulberry-api",
    database: databaseConnected ? "connected" : "unavailable",
  });
});

// Login (staff password / client OTP)
app.use("/api/auth", authRoutes);

// Shared price list + venues
app.use("/api/config", configRoutes);

// Consultation bookings (login required)
app.use("/api/bookings", bookingRoutes);

// Confirmed wedding bookings + dashboard figures (staff only)
app.use("/api/wedding-bookings", weddingBookingRoutes);
app.use("/api/drafts", draftRoutes);

// MongoDB-backed package/function galleries and quotation PDFs
app.use("/api/package-images", packageImageRoutes);
app.use("/api/package-quotes", packageQuoteRoutes);

// Enquiry API routes (login required)
app.use("/api/enquiries", enquiryRoutes);

// Photo API routes
app.use("/api/photos", photoRoutes);

// Serve ONLY the website files (never the server folder, .env or keys)
app.use("/src", express.static(path.join(siteRoot, "src")));
app.get("/", (_req, res) => res.sendFile(path.join(siteRoot, "index.html")));

const PORT = process.env.PORT || 5000;

async function connectDatabaseWithRetry() {
  try {
    await connectDB();
  } catch (error) {
    console.error("MongoDB connection failed. Retrying in 5 seconds:", error.message);
    const retry = setTimeout(connectDatabaseWithRetry, 5000);
    retry.unref();
    return;
  }

  console.log("MongoDB Atlas connected");
  // Make indexes match the current models (removes leftovers from the first version of the project,
  // such as the old unique "key_1" index on counters)
  try {
    await Counter.syncIndexes();
    await Booking.syncIndexes();
    await WeddingBooking.syncIndexes();
    await ClientAccount.syncIndexes();
    await ClientDraft.syncIndexes();
    await PackageImage.syncIndexes();
    await QuotePdf.syncIndexes();
    console.log("Database indexes ready");
  } catch (error) {
    console.error("Database index sync failed:", error.message);
  }
}

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
  startPhotoWarmup(); // load Drive photos into memory before visitors arrive
  connectDatabaseWithRetry();
});

