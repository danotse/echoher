import { z } from "zod";
import { ReportFlow } from "./ReportFlow";

const id = z.string().min(1).max(64);
const proposalSchema = z.object({ proposalId: id, organizationId: id });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const proposal = proposalSchema.safeParse(await searchParams);
  return <ReportFlow proposal={proposal.success ? proposal.data : undefined} />;
}
