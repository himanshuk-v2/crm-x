import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";


export const metadata: Metadata = {
  title: "CRM-X | Sales workspace",
  description: "A simple, focused sales CRM.",
  icons: { icon: "/api/favicon" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: "try { var match = document.cookie.match(/(?:^|; )crm-x-accent=([^;]+)/); if (match) { var accent = decodeURIComponent(match[1]); if (/^#[0-9a-fA-F]{6}$/.test(accent)) { var style = document.createElement('style'); style.id = 'crm-accent-bootstrap'; style.textContent = ':root{--crm-accent:' + accent + '}'; document.head.appendChild(style); } } } catch (_) {}" }} />
        {children}
        <Toaster position="bottom-center" richColors />
      </body>
    </html>
  );
}
