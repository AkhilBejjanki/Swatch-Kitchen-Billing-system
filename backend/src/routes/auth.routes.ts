import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { supabase } from "../db/supabase.js";
import { env } from "../env.js";
import { requireAuth } from "../middleware/auth.js";
import type { AppUser, JwtPayload } from "../types.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

router.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword(body);

    if (authError || !authData.user?.email) {
      res.status(401).json({ error: "Incorrect username or password" });
      return;
    }

    const { data: user, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("id", authData.user.id)
      .eq("is_active", true)
      .single<AppUser>();

    if (userError || !user) {
      res.status(403).json({ error: "User account is inactive or missing" });
      return;
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    };
    const expiresIn = user.role === "staff" ? "12h" : "30d";
    const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn });

    res.json({ token, user: payload, expiresIn });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", requireAuth, (_req, res) => {
  res.status(204).send();
});

export default router;
