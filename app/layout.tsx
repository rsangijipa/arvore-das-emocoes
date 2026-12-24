import type { Metadata, Viewport } from "next";

import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";

import { IS_DESKTOP } from "@/lib/client/desktop";

import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Árvore das Emoções",
  description:
    "Uma árvore 3D gerada do zero a cada visita. Toque nas folhas luminosas para receber mensagens de acolhimento.",
  // o programa de Windows nao e instalado pelo navegador
  manifest: IS_DESKTOP ? undefined : "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#0D1422",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${fontVariables} antialiased`}>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
