import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mall Paseo Music - Rockola Colaborativa",
  description: "Escanea el código QR en la pantalla del centro comercial, envía tus canciones favoritas de YouTube y sé parte de la banda sonora del Mall en tiempo real.",
  keywords: ["Rockola Colaborativa", "Mall Paseo Music", "Next.js Jukebox", "Música Mall", "YouTube Player API"],
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal?: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full bg-[#F9F9F9] text-[#111111] antialiased">
      <head>
        {/* Load Inter font from Google Fonts */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800;900&display=swap" rel="stylesheet" />
        {/* Set viewport for responsive mobile design */}
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      </head>
      <body className="min-h-full flex flex-col font-sans selection:bg-[#FFE600] selection:text-[#111111]">
        {children}
        {modal}
      </body>
    </html>
  );
}
