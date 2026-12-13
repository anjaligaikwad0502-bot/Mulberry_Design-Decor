import jwt from "jsonwebtoken";
import User from "../models/User.js";

export function signToken(payload, expiresIn) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or too short.");
  }
  return jwt.sign(payload, secret, { expiresIn });
}

export function requireAuth(role) {
  return async (req, res, next) => {
    const secret = process.env.JWT_SECRET;
    const authorization = req.get("authorization") || "";
    const match = /^Bearer\s+(.+)$/i.exec(authorization);

    if (!secret || !match) {
      return res.status(401).json({ success: false, message: "Please sign in." });
    }

    let user;
    try {
      user = jwt.verify(match[1], secret);
    } catch {
      return res.status(401).json({ success: false, message: "Please sign in again." });
    }

    if (
      !user ||
      typeof user !== "object" ||
      !["staff", "client"].includes(user.role) ||
      (role && user.role !== role)
    ) {
      return res.status(403).json({ success: false, message: "Not allowed." });
    }

    if (user.role === "staff") {
      if (!user.id || !Number.isInteger(user.authVersion)) {
        return res.status(401).json({ success: false, message: "Please sign in again." });
      }

      try {
        const account = await User.findById(user.id)
          .select("username active authVersion")
          .lean();
        if (
          !account ||
          !account.active ||
          account.username !== user.username ||
          account.authVersion !== user.authVersion
        ) {
          return res.status(401).json({ success: false, message: "Please sign in again." });
        }
      } catch (error) {
        console.error("Staff session check failed:", error.message);
        return res.status(503).json({ success: false, message: "Could not verify staff access." });
      }
    }

    req.user = user;
    return next();
  };
}
