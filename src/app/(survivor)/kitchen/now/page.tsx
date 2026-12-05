import { Screen } from "@/components/Screen";
import { CrisisCard } from "@/components/safety";

export default function Page() {
  return (
    <Screen ns="now" backHref="/kitchen">
      <CrisisCard />
    </Screen>
  );
}
