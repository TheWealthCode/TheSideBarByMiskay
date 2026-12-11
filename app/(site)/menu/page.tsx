import type { Metadata } from "next";
import MenuClient from "@/components/customer/MenuClient";

export const metadata: Metadata = { title: "Menu", description: "Breakfast, brunch, grills, pasta, burgers, cocktails and more from The Side Bar by Miskay, Lekki Phase 1." };

export default function MenuPage() {
  return <MenuClient />;
}
