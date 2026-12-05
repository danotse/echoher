import type { ReactNode } from "react";
import { DisguiseShell } from "@/components/safety";

// A helper may be sitting with her, so helper screens keep the disguise too. Each page renders
// QuickExit itself: the session swaps the Exit pill for its own "End & wipe" control.
export default function HelperLayout({ children }: { children: ReactNode }) {
  return <DisguiseShell>{children}</DisguiseShell>;
}
