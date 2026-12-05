import { Suspense } from "react";
import { ReferralCard } from "./ReferralCard";

export default function Page() {
  return (
    <Suspense>
      <ReferralCard />
    </Suspense>
  );
}
