import CRMApp from "@/components/crm-app";
import { TaskDetailPage } from "@/components/task-pages";
export default async function TaskDetailRoute({ params }: { params: Promise<{ pipelineSlug: string }> }) {
  const { pipelineSlug } = await params;
  return <CRMApp initialPage="Activities"><TaskDetailPage taskSlug={pipelineSlug} /></CRMApp>;
}
