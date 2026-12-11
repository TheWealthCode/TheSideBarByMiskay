import type { Metadata } from "next";
import OrderTracker from "@/components/customer/OrderTracker";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export default function OrderPage({ params }: { params: { id: string } }) {
  return <OrderTracker id={params.id} />;
}
