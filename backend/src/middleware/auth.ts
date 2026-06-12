import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env.js";
import type { ApiErrorBody, JwtPayload, UserRole } from "../types.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: JwtPayload;
  }
}

function isJwtPayload(value: unknown): value is JwtPayload {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.sub === "string" &&
    typeof candidate.email === "string" &&
    typeof candidate.name === "string" &&
    (candidate.role === "admin" || candidate.role === "staff")
  );
}

export function requireAuth(req: Request, res: Response<ApiErrorBody>, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    res.status(401).json({ error: "Missing authorization token" });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (!isJwtPayload(decoded)) {
      res.status(401).json({ error: "Invalid authorization token" });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Session expired. Please log in again." });
  }
}

export function requireRole(roles: UserRole[]) {
  return (req: Request, res: Response<ApiErrorBody>, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Missing user session" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "You are not allowed to access this area" });
      return;
    }
    next();
  };
}

export const adminOnly = () => requireRole(["admin"]);
export const staffOrAdmin = () => requireRole(["staff", "admin"]);
