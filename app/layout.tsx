import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "CRM-X | Sales workspace", description: "A simple, focused sales CRM." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
