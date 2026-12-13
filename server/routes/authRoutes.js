import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import ClientAccount from "../models/ClientAccount.js";
import { signToken, requireAuth } from "../middleware/auth.js";

const router = express.Router();

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
const MAX_FAILED = 8; // wrong passwords before the account pauses
const LOCK_MS = 15 * 60 * 1000;

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const cleanEmail = (v) => String(v || "").trim().toLowerCase();

// ---------- Mulberry staff: username + password ----------
router.post(
  "/staff/login",
  limiter(100, "Too many login attempts. Try again in 15 minutes."),
  async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim().toLowerCase();
      const password = String(req.body?.password || "");

      if (!username || !password) return fail(res, 400, "Enter username and password.");
      if (mongoose.connection.readyState !== 1) {
        return fail(res, 503, "Staff login is temporarily unavailable while the database reconnects. Please retry shortly.");
      }

      const user = await User.findOne({ username, active: true });
      // Always run bcrypt so response time does not reveal whether the user exists
      const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

      if (!user || !ok) return fail(res, 401, "Wrong username or password.");

      user.lastLoginAt = new Date();
      await user.save();

      res.json({
        success: true,
        token: signToken({
          role: "staff",
          id: String(user._id),
          username: user.username,
          authVersion: user.authVersion || 0,
        }, "12h"),
        user: { role: "staff", username: user.username },
      });
    } catch (error) {
      console.error("Staff login error:", error.message);
      fail(
        res,
        error.name === "MongooseServerSelectionError" ? 503 : 500,
        error.name === "MongooseServerSelectionError"
          ? "Staff login is temporarily unavailable because the database cannot be reached."
          : "Login failed. Please try again."
      );
    }
  }
);

router.post(
  "/staff/reset",
  limiter(5, "Too many reset attempts. Try again in 15 minutes."),
  async (req, res) => {
    const configuredSecret = process.env.STAFF_RESET_SECRET || "";
    if (Buffer.byteLength(configuredSecret, "utf8") < 32) {
      return fail(res, 503, "Staff credential reset is not configured. Contact the site operator.");
    }

    const suppliedSecret = Buffer.from(String(req.body?.resetSecret || ""), "utf8");
    const expectedSecret = Buffer.from(configuredSecret, "utf8");
    if (
      suppliedSecret.length !== expectedSecret.length ||
      !timingSafeEqual(suppliedSecret, expectedSecret)
    ) {
      return fail(res, 403, "Recovery secret is invalid.");
    }

    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!username || username.length > 80) {
      return fail(res, 400, "Username must be between 1 and 80 characters.");
    }
    if (password.length < 10 || Buffer.byteLength(password, "utf8") > 72) {
      return fail(res, 400, "Password must be at least 10 characters and no more than 72 bytes.");
    }
    if (req.body?.replaceAll !== true) {
      return fail(res, 400, "Confirm that all existing staff logins will be replaced.");
    }

    let session;
    try {
      const passwordHash = await bcrypt.hash(password, 12);
      session = await User.startSession();
      await session.withTransaction(async () => {
        await User.updateMany({}, { $set: { active: false } }, { session });

        const account = await User.findOne({ username }).session(session);
        if (account) {
          account.passwordHash = passwordHash;
          account.active = true;
          account.authVersion = (account.authVersion || 0) + 1;
          await account.save({ session });
        } else {
          await User.create(
            [{ username, passwordHash, active: true, role: "staff", authVersion: 1 }],
            { session }
          );
        }
      });

      return res.json({
        success: true,
        message: "Staff credentials updated. Sign in with the new username and password.",
      });
    } catch (error) {
      if (error.code === 11000) {
        return fail(res, 409, "That username is already in use.");
      }
      console.error("Staff credential reset error:", error.message);
      return fail(res, 500, "Could not reset staff credentials.");
    } finally {
      if (session) {
        await session.endSession().catch((error) => {
          console.error("Staff reset session cleanup failed:", error.message);
        });
      }
    }
  }
);

// ---------- Clients: name + email + password ----------
const clientSession = (c) => ({
  token: signToken({ role: "client", id: String(c._id), email: c.email, name: c.name }, "30d"),
  user: { role: "client", id: String(c._id), email: c.email, name: c.name },
});

router.post(
  "/client/signup",
  limiter(10, "Too many sign-up attempts. Try again later."),
  async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim().replace(/\s+/g, " ");
      const email = cleanEmail(req.body?.email);
      const password = String(req.body?.password || "");

      if (name.length < 2 || name.length > 80) return fail(res, 400, "Enter your name.");
      if (!EMAIL_RE.test(email) || email.length > 120) return fail(res, 400, "Enter a valid email address.");
      if (password.length < 8) return fail(res, 400, "Password must be at least 8 characters.");
      if (password.length > 72) return fail(res, 400, "Password can be at most 72 characters.");

      if (await ClientAccount.exists({ email })) {
        return fail(res, 409, "An account with this email already exists. Please sign in instead.");
      }

      let client;
      try {
        client = await ClientAccount.create({
          name,
          email,
          passwordHash: await bcrypt.hash(password, 10),
          lastLoginAt: new Date(),
        });
      } catch (error) {
        if (error.code === 11000) {
          return fail(res, 409, "An account with this email already exists. Please sign in instead.");
        }
        throw error;
      }

      res.status(201).json({ success: true, ...clientSession(client) });
    } catch (error) {
      console.error("Client signup error:", error.message);
      fail(res, 500, "Could not create the account. Please try again.");
    }
  }
);

router.post(
  "/client/login",
  limiter(20, "Too many login attempts. Try again in 15 minutes."),
  async (req, res) => {
    try {
      const email = cleanEmail(req.body?.email);
      const password = String(req.body?.password || "");
      if (!email || !password) return fail(res, 400, "Enter your email and password.");

      const client = await ClientAccount.findOne({ email, active: true });

      if (client && client.lockedUntil && client.lockedUntil > new Date()) {
        return fail(res, 429, "Too many wrong passwords. Please try again in a few minutes.");
      }

      // Always run bcrypt so response time does not reveal whether the email exists
      const ok = await bcrypt.compare(password, client ? client.passwordHash : DUMMY_HASH);

      if (!client || !ok) {
        if (client) {
          client.failedLogins = (client.failedLogins || 0) + 1;
          if (client.failedLogins >= MAX_FAILED) {
            client.lockedUntil = new Date(Date.now() + LOCK_MS);
            client.failedLogins = 0;
          }
          await client.save();
        }
        return fail(res, 401, "Wrong email or password.");
      }

      client.failedLogins = 0;
      client.lockedUntil = undefined;
      client.lastLoginAt = new Date();
      await client.save();

      res.json({ success: true, ...clientSession(client) });
    } catch (error) {
      console.error("Client login error:", error.message);
      fail(res, 500, "Login failed. Please try again.");
    }
  }
);

router.get("/me", requireAuth(), (req, res) => {
  res.json({
    success: true,
    user: {
      role: req.user.role,
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      username: req.user.username,
    },
  });
});

export default router;
