import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { z } from "zod";
import type { UserRole } from "../types.js";

dotenv.config();

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_KEY: z.string().min(1),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(12),
  STAFF_EMAIL: z.string().email(),
  STAFF_PASSWORD: z.string().min(8)
});

const env = envSchema.parse(process.env);
const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface SeedUser {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}

async function findAuthUserId(email: string): Promise<string | null> {
  const pageSize = 1000;
  for (let page = 1; page < 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) throw new Error(error.message);
    const found = data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (found) return found.id;
    if (data.users.length < pageSize) return null;
  }
  return null;
}

async function upsertUser(seed: SeedUser): Promise<void> {
  const existingId = await findAuthUserId(seed.email);
  const userId = existingId ?? await createAuthUser(seed);

  if (existingId) {
    const { error } = await supabase.auth.admin.updateUserById(existingId, {
      password: seed.password,
      email_confirm: true,
      user_metadata: {
        name: seed.name,
        role: seed.role
      }
    });
    if (error) throw new Error(error.message);
  }

  const { error: profileError } = await supabase
    .from("users")
    .upsert({
      id: userId,
      email: seed.email,
      name: seed.name,
      role: seed.role,
      is_active: true
    }, { onConflict: "email" });

  if (profileError) throw new Error(profileError.message);
}

async function createAuthUser(seed: SeedUser): Promise<string> {
  const { data, error } = await supabase.auth.admin.createUser({
    email: seed.email,
    password: seed.password,
    email_confirm: true,
    user_metadata: {
      name: seed.name,
      role: seed.role
    }
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error(`Could not create ${seed.role} user`);
  return data.user.id;
}

async function main(): Promise<void> {
  await upsertUser({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    name: "Swach Kitchen Admin",
    role: "admin"
  });
  await upsertUser({
    email: env.STAFF_EMAIL,
    password: env.STAFF_PASSWORD,
    name: "Counter Staff",
    role: "staff"
  });
  console.log("Seeded Supabase Auth users and public user profiles.");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown seed error";
  console.error(message);
  process.exitCode = 1;
});
