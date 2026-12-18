import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";


export const metadata: Metadata = {
  title: "CRM-X | Sales workspace",
  description: "A simple, focused sales CRM.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: "try { var match = document.cookie.match(/(?:^|; )crm-x-accent=([^;]+)/); if (match) { var accent = decodeURIComponent(match[1]); if (/^#[0-9a-fA-F]{6}$/.test(accent)) document.documentElement.style.setProperty('--crm-accent', accent); } } catch (_) {}" }} />
        {children}
        <Toaster position="bottom-center" richColors />
      </body>
    </html>
  );
}
