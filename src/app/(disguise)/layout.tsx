import type { ReactNode } from "react";
import { DisguiseShell } from "@/components/safety";

export default function DisguiseLayout({ children }: { children: ReactNode }) {
  return <DisguiseShell>{children}</DisguiseShell>;
}
