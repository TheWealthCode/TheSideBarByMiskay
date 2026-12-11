import type { Metadata } from "next";
import TrackForm from "@/components/customer/TrackForm";
export const metadata: Metadata = { title: "Track your order", robots: { index: false } };
export default function TrackPage() {
  return <TrackForm />;
}
