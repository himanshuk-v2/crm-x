import DealPage from "@/components/deal-page";

export default async function DealRoute({ params }: { params: Promise<{ pipelineSlug: string; dealSlug: string }> }) {
  const { pipelineSlug, dealSlug } = await params;
  return <DealPage pipelineSlug={pipelineSlug} dealSlug={dealSlug} />;
}
