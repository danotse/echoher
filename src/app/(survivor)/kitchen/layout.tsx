import type { ReactNode } from "react";
import { PinGate } from "@/components/safety";

export default function KitchenLayout({ children }: { children: ReactNode }) {
  return <PinGate>{children}</PinGate>;
}
