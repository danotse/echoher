"use client";

import { useRouter } from "next/navigation";
import { FailsafeScreen } from "@/components/safety";
import { askForPersonOnOpen } from "@/lib/chat/client";

// Help now (Failsafe.dc.html), reachable any time from home.
export default function Page() {
  const router = useRouter();
  return (
    <FailsafeScreen
      reason="manual"
      onBack={() => router.push("/kitchen")}
      onPerson={() => {
        askForPersonOnOpen();
        router.push("/kitchen/ask");
      }}
    />
  );
}
