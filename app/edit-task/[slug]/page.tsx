"use client";
import CRMApp from "@/components/crm-app";
import { TaskFormPage } from "@/components/task-pages";
export default async function EditTaskRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CRMApp initialPage="Activities"><TaskFormPage taskSlug={slug} /></CRMApp>;
}
