import { Suspense } from "react";
import { ConsentDial } from "./ConsentDial";

export default function Page() {
  return (
    <Suspense>
      <ConsentDial />
    </Suspense>
  );
}
