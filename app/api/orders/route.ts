import { body, clientIp, json, route } from "@/lib/api";
import { currentAccount } from "@/lib/auth";
import { customerView, createOrder } from "@/lib/orders";
import { checkoutSchema } from "@/lib/schemas";
import { getSettings, rateLimit } from "@/lib/store";
import { isValidPhone } from "@/lib/format";
import { ApiError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Customer checkout. Prices, availability, stock and fulfilment are all re-validated on the server. */
export const POST = route(async (req) => {
  await rateLimit(`order:${clientIp(req)}`, 12, 600);
  const input = await body(req, checkoutSchema);
  if (!isValidPhone(input.customer.phone)) throw new ApiError(400, "Please enter a valid phone number (WhatsApp number preferred).");
  const user = await currentAccount("customer");
  const order = await createOrder({ ...input, customer: { ...input.customer, email: input.customer.email || undefined } }, user?.id);
  const settings = await getSettings();
  return json({ order: customerView(order, settings) }, 201);
});
