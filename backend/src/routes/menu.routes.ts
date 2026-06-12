import { Router } from "express";
import { z } from "zod";
import { supabase } from "../db/supabase.js";
import { adminOnly, requireAuth, staffOrAdmin } from "../middleware/auth.js";
import type { Category, Item, Variant } from "../types.js";

const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(1),
  display_order: z.number().int().min(0).default(0)
});

const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1),
  price_paise: z.number().int().positive(),
  display_order: z.number().int().min(0).default(0)
});

const itemSchema = z.object({
  category_id: z.string().uuid(),
  name: z.string().trim().min(1),
  is_available: z.boolean().default(true),
  display_order: z.number().int().min(0).default(0),
  variants: z.array(variantInputSchema).min(1)
});

const availabilitySchema = z.object({
  is_available: z.boolean()
});

function normalizeMenu(rows: Category[], staffView: boolean): Category[] {
  return rows
    .map((category) => ({
      ...category,
      items: category.items
        .filter((item) => (staffView ? item.is_available : true))
        .map((item) => ({
          ...item,
          variants: [...item.variants].sort((a, b) => a.display_order - b.display_order)
        }))
        .sort((a, b) => a.display_order - b.display_order)
    }))
    .sort((a, b) => a.display_order - b.display_order);
}

async function getMenu(staffView: boolean): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*, items(*, variants(*))")
    .order("display_order", { ascending: true });

  if (error) throw new Error(error.message);
  return normalizeMenu((data ?? []) as Category[], staffView);
}

router.get("/", requireAuth, staffOrAdmin(), async (req, res, next) => {
  try {
    res.json(await getMenu(req.user?.role === "staff"));
  } catch (error) {
    next(error);
  }
});

router.get("/all", requireAuth, adminOnly(), async (_req, res, next) => {
  try {
    res.json(await getMenu(false));
  } catch (error) {
    next(error);
  }
});

router.post("/categories", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const body = categorySchema.parse(req.body);
    const { data, error } = await supabase.from("categories").insert(body).select("*").single<Category>();
    if (error) throw new Error(error.message);
    res.status(201).json(data);
  } catch (error) {
    next(error);
  }
});

router.put("/categories/:id", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const body = categorySchema.parse(req.body);
    const { data, error } = await supabase
      .from("categories")
      .update(body)
      .eq("id", req.params.id)
      .select("*")
      .single<Category>();
    if (error) throw new Error(error.message);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

router.delete("/categories/:id", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const { error } = await supabase.from("categories").delete().eq("id", req.params.id);
    if (error) throw new Error(error.message);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.post("/items", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const body = itemSchema.parse(req.body);
    const { data: item, error: itemError } = await supabase
      .from("items")
      .insert({
        category_id: body.category_id,
        name: body.name,
        is_available: body.is_available,
        display_order: body.display_order
      })
      .select("*")
      .single<Item>();
    if (itemError || !item) throw new Error(itemError?.message ?? "Item was not created");

    const variants = body.variants.map((variant) => ({ ...variant, item_id: item.id }));
    const { error: variantError } = await supabase.from("variants").insert(variants);
    if (variantError) throw new Error(variantError.message);

    res.status(201).json({ ...item, variants });
  } catch (error) {
    next(error);
  }
});

router.put("/items/:id", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const body = itemSchema.parse(req.body);
    const { data: item, error: itemError } = await supabase
      .from("items")
      .update({
        category_id: body.category_id,
        name: body.name,
        is_available: body.is_available,
        display_order: body.display_order
      })
      .eq("id", req.params.id)
      .select("*")
      .single<Item>();
    if (itemError || !item) throw new Error(itemError?.message ?? "Item was not updated");

    const { error: deleteError } = await supabase.from("variants").delete().eq("item_id", req.params.id);
    if (deleteError) throw new Error(deleteError.message);

    const variants = body.variants.map((variant) => ({
      item_id: req.params.id,
      label: variant.label,
      price_paise: variant.price_paise,
      display_order: variant.display_order
    }));
    const { data: savedVariants, error: variantError } = await supabase
      .from("variants")
      .insert(variants)
      .select("*");
    if (variantError) throw new Error(variantError.message);

    res.json({ ...item, variants: (savedVariants ?? []) as Variant[] });
  } catch (error) {
    next(error);
  }
});

router.delete("/items/:id", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const { error } = await supabase.from("items").delete().eq("id", req.params.id);
    if (error) throw new Error(error.message);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.patch("/items/:id/availability", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const body = availabilitySchema.parse(req.body);
    const { data, error } = await supabase
      .from("items")
      .update({ is_available: body.is_available })
      .eq("id", req.params.id)
      .select("*")
      .single<Item>();
    if (error) throw new Error(error.message);
    res.json(data);
  } catch (error) {
    next(error);
  }
});

export default router;
