"use client";

import { useParams } from "next/navigation";
import CRMApp from "@/components/crm-app";

export default function PipelineDetailPage(){
  const params=useParams<{slug:string}>();
  return <CRMApp initialPage="Pipeline detail" initialPipelineSlug={params.slug} />;
}
