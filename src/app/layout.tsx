import type { Metadata, Viewport } from "next";
import { LangSwitch } from "./components";
import { getDict } from "@/lib/locale";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.title.join(" "), description: t.description, manifest: "/manifest.webmanifest" };
}

export const viewport: Viewport = { themeColor: "#05010a" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getDict();
  return (
    <html lang={locale}>
      <body>
        <div className="crt" aria-hidden />
        <div className="glowbg" aria-hidden />
        <div className="fog" aria-hidden />
        <main className="wrap">
          <LangSwitch locale={locale} />
          {children}
          <footer className="muted credit">
            Cities: <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">GeoNames</a> · CC BY 4.0
          </footer>
        </main>
      </body>
    </html>
  );
}
