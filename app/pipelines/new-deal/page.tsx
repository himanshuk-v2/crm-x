import CRMApp from "@/components/crm-app";
import NewDealPage from "@/components/new-deal-page";
export default async function NewDealRoute({searchParams}:{searchParams:Promise<{pipeline?:string;stage?:string}>}){const params=await searchParams;return <CRMApp initialPage="Pipelines"><NewDealPage initialPipelineSlug={params.pipeline} initialStage={params.stage}/></CRMApp>}
