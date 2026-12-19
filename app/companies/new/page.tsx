"use client";
import CRMApp from "@/components/crm-app";
import CompanyPage from "@/components/company-page";
export default function NewCompanyPage() {
  return <CRMApp initialPage="Companies"><CompanyPage /></CRMApp>;
}
