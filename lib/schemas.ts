import { z } from "zod";
import { STAFF_PERMISSIONS } from "./types";

const id = z.string().min(1).max(80).regex(/^[a-z0-9][a-z0-9-_:]*$/i, "Invalid id");
const money = z.number().int().min(0).max(100_000_000);

export const lineSelectionSchema = z.object({
  productId: z.string().min(1).max(80),
  variantId: z.string().max(80).optional(),
  options: z.record(z.string(), z.array(z.string().max(80)).max(20)).default({}),
  removed: z.array(z.string().max(80)).max(30).default([]),
  qty: z.number().int().min(1).max(100),
  note: z.string().max(200).optional(),
});

export const checkoutSchema = z.object({
  idempotencyKey: z.string().min(8).max(80),
  customer: z.object({
    name: z.string().trim().min(2, "Please enter your name").max(80),
    phone: z.string().trim().min(7).max(25),
    email: z.string().trim().email().max(120).optional().or(z.literal("")),
  }),
  fulfilment: z.object({
    type: z.enum(["delivery", "pickup"]),
    address: z.string().max(250).optional(),
    area: z.string().max(100).optional(),
    landmark: z.string().max(150).optional(),
    zoneId: z.string().max(80).optional(),
    pickupTime: z.string().max(40).nullable().optional(),
  }),
  items: z.array(lineSelectionSchema).min(1).max(40),
  notes: z.string().max(500).optional(),
  couponCode: z.string().max(40).optional(),
});

export const categorySchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1).max(80),
  group: z.enum(["food", "drinks", "bar"]),
  description: z.string().max(300).optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  visible: z.boolean().default(true),
});

const choiceSchema = z.object({
  id: id,
  name: z.string().trim().min(1).max(80),
  priceDelta: z.number().int().min(-1_000_000).max(10_000_000),
  ingredientId: z.string().max(80).optional().or(z.literal("")),
});
export const productSchema = z.object({
  id: id.optional(),
  categoryId: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(600).default(""),
  price: money,
  variants: z
    .array(z.object({ id, name: z.string().trim().min(1).max(60), price: money, ingredientId: z.string().max(80).optional().or(z.literal("")) }))
    .max(12)
    .optional(),
  optionGroups: z
    .array(z.object({ id, name: z.string().trim().min(1).max(60), required: z.boolean(), max: z.number().int().min(1).max(20), choices: z.array(choiceSchema).min(1).max(30) }))
    .max(8)
    .optional(),
  ingredients: z.array(z.object({ ingredientId: z.string().min(1).max(80), essential: z.boolean(), removable: z.boolean() })).max(30).optional(),
  trackStock: z.boolean().optional(),
  stock: z.number().int().min(0).max(100000).nullable().optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
  visible: z.boolean().default(true),
  orderable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  image: z.string().max(500).optional(),
  ageRestricted: z.boolean().optional(),
});

export const ingredientSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(200).optional(),
  unit: z.string().trim().min(1).max(20).default("portion"),
  trackQty: z.boolean().default(false),
  minThreshold: z.number().min(0).max(100000).nullable().optional(),
  qty: z.number().min(0).max(1_000_000).optional(),
});

export const staffSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().max(25).optional(),
  role: z.enum(["order_manager", "kitchen", "inventory_manager", "general"]),
  permissions: z.array(z.enum(STAFF_PERMISSIONS)),
  status: z.enum(["active", "suspended"]).default("active"),
  password: z.string().min(8).max(128).optional(),
});

export const adminAccountSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  role: z.enum(["owner", "editor"]),
  status: z.enum(["active", "suspended"]).default("active"),
  password: z.string().min(8).max(128).optional(),
});

export const couponSchema = z.object({
  code: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only"),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().min(1).max(10_000_000),
  minOrder: money.default(0),
  active: z.boolean().default(true),
  expiresAt: z.number().int().nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  description: z.string().max(200).optional(),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
export const settingsSectionsSchema = z
  .object({
    business: z.object({
      name: z.string().trim().min(1).max(80),
      tagline: z.string().max(120),
      type: z.enum(["restaurant", "food_delivery", "grocery", "retail", "fashion", "electronics", "general", "other"]),
      description: z.string().max(600),
      phone: z.string().max(30),
      whatsapp: z.string().regex(/^\d{10,15}$/, "WhatsApp number: digits only, with country code (e.g. 2349046146129)"),
      email: z.string().max(120),
      instagram: z.string().max(60),
      currency: z.literal("NGN"),
    }),
    location: z.object({
      address: z.string().trim().min(5).max(250),
      lat: z.number().min(-90).max(90).nullable(),
      lng: z.number().min(-180).max(180).nullable(),
      placeId: z.string().max(200),
      mapsUrl: z.string().max(500).refine((v) => v === "" || /^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(v), "Must be a Google Maps link"),
      description: z.string().max(400),
      parkingNote: z.string().max(300),
    }),
    hours: z.object({
      verified: z.boolean(),
      enforce: z.boolean(),
      days: z.array(z.object({ day: z.number().int().min(0).max(6), closed: z.boolean(), open: hhmm, close: hhmm })).length(7),
    }),
    fulfilment: z.object({
      delivery: z.object({
        enabled: z.boolean(),
        fee: money,
        freeAbove: money.nullable(),
        minOrder: money,
        estimate: z.string().max(200),
        zones: z.array(z.object({ id, name: z.string().trim().min(1).max(60), fee: money })).max(40),
        feeNote: z.string().max(120),
      }),
      pickup: z.object({
        enabled: z.boolean(),
        prepMinutes: z.number().int().min(0).max(240),
        instructions: z.string().max(400),
        scheduling: z.boolean(),
        slotMinutes: z.number().int().min(5).max(120),
      }),
    }),
    ordering: z.object({
      accepting: z.boolean(),
      closedMessage: z.string().max(200),
      requirePaymentBeforeProcessing: z.boolean(),
      essentialRule: z.enum(["auto", "flag"]),
      maxQtyPerLine: z.number().int().min(1).max(100),
    }),
    payments: z.object({ method: z.literal("whatsapp"), instructions: z.string().max(500) }),
    content: z.object({
      heroTitle: z.string().max(100),
      heroSubtitle: z.string().max(240),
      announcement: z.string().max(200),
      about: z.array(z.string().max(800)).max(8),
      faq: z.array(z.object({ q: z.string().min(1).max(200), a: z.string().min(1).max(800) })).max(30),
    }),
    appearance: z.object({ accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #9fd3b0") }),
    packages: z
      .array(
        z.object({
          id,
          name: z.string().max(80),
          price: money,
          priceNote: z.string().max(80),
          when: z.string().max(120),
          description: z.string().max(300),
          sections: z.array(z.object({ title: z.string().max(60), pick: z.string().max(40).optional(), items: z.array(z.string().max(120)).max(40) })).max(6),
        }),
      )
      .max(10),
  })
  .partial();
