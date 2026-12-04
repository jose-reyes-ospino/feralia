import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "El Palomar Maldito",
  description: "Correo por palomas mensajeras, con fantasmas. Una paloma solo vuela a casa.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#05010a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <div className="crt" aria-hidden />
        <div className="glowbg" aria-hidden />
        <div className="fog" aria-hidden />
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
