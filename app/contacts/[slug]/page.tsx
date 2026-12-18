"use client";
import CRMApp from "@/components/crm-app";
import ContactPage from "@/components/contact-page";
export default function IndividualContactPage() {
  return <CRMApp initialPage="Contacts"><ContactPage /></CRMApp>;
}
