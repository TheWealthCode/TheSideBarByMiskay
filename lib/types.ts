// Shared types — used by server code, API routes and the three portals.

export type Availability = "available" | "unavailable" | "out_of_stock";
export type Realm = "customer" | "staff" | "admin";
export type BusinessType =
  | "restaurant"
  | "food_delivery"
  | "grocery"
  | "retail"
  | "fashion"
  | "electronics"
  | "general"
  | "other";

// ───────────── Catalogue ─────────────
export interface Category {
  id: string;
  name: string;
  slug: string;
  group: "food" | "drinks" | "bar";
  description?: string;
  sortOrder: number;
  visible: boolean;
}

export interface Variant {
  id: string;
  name: string;
  /** absolute price in naira */
  price: number;
  /** if this variant needs an ingredient (e.g. prawns), it is disabled when that ingredient is not available */
  ingredientId?: string;
}

export interface OptionChoice {
  id: string;
  name: string;
  /** naira added to the price */
  priceDelta: number;
  ingredientId?: string;
}

export interface OptionGroup {
  id: string;
  name: string;
  required: boolean;
  /** max number of choices the customer can pick */
  max: number;
  choices: OptionChoice[];
}

export interface ProductIngredient {
  ingredientId: string;
  /** If an essential ingredient is unavailable the product is flagged / switched off (see settings.ordering.essentialRule) */
  essential: boolean;
  /** Customer may ask to leave this out ("no onions") */
  removable: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  /** base price in naira (the "from" price when variants exist) */
  price: number;
  variants?: Variant[];
  optionGroups?: OptionGroup[];
  ingredients?: ProductIngredient[];
  /** if true a counter in Redis limits how many can be sold (atomic decrement at checkout) */
  trackStock?: boolean;
  tags?: string[];
  visible: boolean;
  /** false = shown for information only, cannot be added to the cart */
  orderable: boolean;
  sortOrder: number;
  image?: string;
  ageRestricted?: boolean;
}

export interface Ingredient {
  id: string;
  name: string;
  description?: string;
  unit: string;
  trackQty: boolean;
  minThreshold?: number;
}

/** What the customer site receives per product, with live availability merged in. */
export interface ProductView extends Product {
  status: Availability;
  reason?: string;
  stockLeft?: number | null;
  flagged?: string[];
  unavailableIngredients: { id: string; name: string; status: Availability }[];
  choiceStatus: Record<string, Availability>;
  variantStatus: Record<string, Availability>;
}

export interface MenuPayload {
  categories: Category[];
  products: ProductView[];
  settings: Settings;
  open: { isOpen: boolean; message: string };
  generatedAt: number;
}

// ───────────── Settings ─────────────
export interface DayHours {
  day: number; // 0 = Sunday
  closed: boolean;
  open: string; // HH:mm
  close: string; // HH:mm
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
}

export interface Settings {
  business: {
    name: string;
    tagline: string;
    type: BusinessType;
    description: string;
    phone: string;
    /** digits only, international format, e.g. 2349046146129 */
    whatsapp: string;
    email: string;
    instagram: string;
    currency: "NGN";
  };
  location: {
    address: string;
    lat: number | null;
    lng: number | null;
    placeId: string;
    mapsUrl: string;
    description: string;
    parkingNote: string;
  };
  hours: {
    /** Until the owner confirms hours, the site does not claim any and does not block orders. */
    verified: boolean;
    enforce: boolean;
    days: DayHours[];
  };
  fulfilment: {
    delivery: {
      enabled: boolean;
      fee: number;
      freeAbove: number | null;
      minOrder: number;
      estimate: string;
      zones: DeliveryZone[];
      feeNote: string;
    };
    pickup: {
      enabled: boolean;
      prepMinutes: number;
      instructions: string;
      scheduling: boolean;
      slotMinutes: number;
    };
  };
  ordering: {
    accepting: boolean;
    closedMessage: string;
    requirePaymentBeforeProcessing: boolean;
    essentialRule: "auto" | "flag";
    maxQtyPerLine: number;
  };
  payments: {
    method: "whatsapp";
    instructions: string;
  };
  content: {
    heroTitle: string;
    heroSubtitle: string;
    announcement: string;
    about: string[];
    faq: { q: string; a: string }[];
  };
  appearance: {
    accent: string; // hex
  };
  packages: PackageDeal[];
}

export interface PackageDeal {
  id: string;
  name: string;
  price: number;
  priceNote: string;
  when: string;
  description: string;
  sections: { title: string; pick?: string; items: string[] }[];
}

// ───────────── Accounts & permissions ─────────────
export const STAFF_PERMISSIONS = [
  "orders.view",
  "orders.confirm",
  "orders.prepare",
  "orders.fulfil",
  "orders.cancel",
  "payments.manage",
  "inventory.manage",
] as const;
export type Permission = (typeof STAFF_PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  "orders.view": "View orders & add notes",
  "orders.confirm": "Confirm / reject new orders",
  "orders.prepare": "Mark processing / ready",
  "orders.fulfil": "Mark dispatched / awaiting pickup / completed",
  "orders.cancel": "Cancel orders",
  "payments.manage": "Mark payments received & refunds",
  "inventory.manage": "Change ingredient & product availability",
};

export type StaffRole = "order_manager" | "kitchen" | "inventory_manager" | "general";

export const ROLE_PRESETS: Record<StaffRole, { label: string; permissions: Permission[] }> = {
  order_manager: {
    label: "Order manager",
    permissions: ["orders.view", "orders.confirm", "orders.prepare", "orders.fulfil", "orders.cancel", "payments.manage"],
  },
  kitchen: { label: "Kitchen / bar preparation", permissions: ["orders.view", "orders.prepare"] },
  inventory_manager: { label: "Inventory manager", permissions: ["inventory.manage", "orders.view"] },
  general: { label: "General staff (custom)", permissions: ["orders.view"] },
};

export type AdminRole = "owner" | "editor";

export interface Account {
  id: string;
  realm: Realm;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  /** staff role key or admin role key */
  role?: string;
  permissions?: string[];
  status: "active" | "suspended";
  createdAt: number;
  lastLoginAt?: number;
}

export type PublicAccount = Omit<Account, "passwordHash">;

export interface Actor {
  realm: "staff" | "admin";
  id: string;
  name: string;
  role: string;
  perms: Set<string>;
  isOwner: boolean;
}

// ───────────── Orders ─────────────
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready"
  | "dispatched"
  | "awaiting_pickup"
  | "completed"
  | "rejected"
  | "cancelled";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready",
  "dispatched",
  "awaiting_pickup",
  "completed",
  "rejected",
  "cancelled",
];

export const ACTIVE_STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "ready", "dispatched", "awaiting_pickup"];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending confirmation",
  confirmed: "Confirmed",
  processing: "Being prepared",
  ready: "Ready",
  dispatched: "Out for delivery",
  awaiting_pickup: "Awaiting pickup",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export type PaymentStatus = "unpaid" | "paid" | "refund_due" | "refunded" | "void";

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Awaiting payment (WhatsApp)",
  paid: "Paid",
  refund_due: "Refund due",
  refunded: "Refunded",
  void: "No payment taken",
};

export interface OrderLine {
  productId: string;
  name: string;
  variantName?: string;
  unitPrice: number;
  qty: number;
  options: { group: string; choice: string; priceDelta: number }[];
  removed: string[];
  note?: string;
  lineTotal: number;
  /** true if stock was reserved for this line (used to restock on reject / cancel) */
  tracked?: boolean;
}

export interface OrderFulfilment {
  type: "delivery" | "pickup";
  address?: string;
  area?: string;
  landmark?: string;
  zoneId?: string;
  zoneName?: string;
  /** ISO string, or null for "as soon as possible" */
  pickupTime: string | null;
  estimate: string;
  instructions?: string;
}

export interface Order {
  id: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  status: OrderStatus;
  customer: { name: string; phone: string; email?: string; userId?: string };
  fulfilment: OrderFulfilment;
  items: OrderLine[];
  totals: { subtotal: number; deliveryFee: number; discount: number; total: number; couponCode?: string };
  notes?: string;
  payment: {
    method: "whatsapp";
    status: PaymentStatus;
    paidAt?: number;
    markedBy?: string;
    note?: string;
  };
  history: { status: OrderStatus; at: number; by: string; note?: string }[];
  staffNotes: { at: number; by: string; text: string }[];
  rejectionReason?: string;
}

/** What a customer is allowed to see of an order. */
export type CustomerOrderView = Omit<Order, "staffNotes" | "version"> & { whatsappNumber: string };

export interface LineSelection {
  productId: string;
  variantId?: string;
  /** groupId -> choiceIds */
  options: Record<string, string[]>;
  /** ingredient ids the customer asked to leave out */
  removed: string[];
  qty: number;
  note?: string;
}

export interface CheckoutInput {
  idempotencyKey: string;
  customer: { name: string; phone: string; email?: string };
  fulfilment: {
    type: "delivery" | "pickup";
    address?: string;
    area?: string;
    landmark?: string;
    zoneId?: string;
    pickupTime?: string | null;
  };
  items: LineSelection[];
  notes?: string;
  couponCode?: string;
}

// ───────────── Misc ─────────────
export interface Coupon {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  active: boolean;
  expiresAt?: number | null;
  usageLimit?: number | null;
  description?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  createdAt: number;
  read: boolean;
}

export interface Notification {
  id: string;
  at: number;
  kind: "order" | "stock" | "system" | "account";
  title: string;
  body?: string;
  href?: string;
}

export interface AuditEntry {
  id: string;
  at: number;
  actorId: string;
  actorName: string;
  realm: string;
  action: string;
  target?: string;
  meta?: Record<string, unknown>;
}
