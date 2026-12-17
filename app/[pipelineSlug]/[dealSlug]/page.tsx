import CRMApp from "@/components/crm-app";
import DealPage from "@/components/deal-page";

export default async function DealRoute({ params }: { params: Promise<{ pipelineSlug: string; dealSlug: string }> }) {
  const { pipelineSlug, dealSlug } = await params;
  return <CRMApp initialPage="Pipelines"><DealPage pipelineSlug={pipelineSlug} dealSlug={dealSlug} embedded /></CRMApp>;
}
