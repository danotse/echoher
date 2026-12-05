import type { ReactNode } from "react";
import { BottomNav } from "@/components/nav/BottomNav";
import { PinGate } from "@/components/safety";

export default function KitchenLayout({ children }: { children: ReactNode }) {
  return (
    <PinGate>
      {children}
      <BottomNav />
    </PinGate>
  );
}
