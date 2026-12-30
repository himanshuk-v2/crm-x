"use client";
import CRMApp from "@/components/crm-app";
import { TaskFormPage } from "@/components/task-pages";
export default function NewTaskRoute() {
  return <CRMApp initialPage="Activities"><TaskFormPage isNew /></CRMApp>;
}
