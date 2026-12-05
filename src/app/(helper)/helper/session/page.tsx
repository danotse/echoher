import { QuickExit } from "@/components/safety";
import { HelperSession } from "./HelperSession";

export default function Page() {
  return (
    <>
      {/* Esc and triple tap still exit; the visible control is the session's "End & wipe". */}
      <QuickExit pill={false} />
      <HelperSession />
    </>
  );
}
