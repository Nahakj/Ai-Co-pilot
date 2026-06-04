import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthGate } from "@/components/AuthGate";

export const metadata: Metadata = {
  title: "AI Co-pilot",
  description: "Talk, and it sorts your life out.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Co-pilot",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1020",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-bg text-text antialiased">
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
