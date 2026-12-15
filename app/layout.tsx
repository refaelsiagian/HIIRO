import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./styles/falling-petals.css";
import "./styles/animations.css";
import { GlobalBackground } from "./components/GlobalBackground";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Akaya+Kanadaka&family=Arbutus+Slab&family=Noto+Sans+JP:wght@100..900&family=Noto+Serif+JP:wght@400;600;700;900&family=Outfit:wght@100..900&display=swap";

export const metadata: Metadata = {
  title: "Hiiro - Learn Kana",
  description: "Learn Hiragana and Katakana",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
      </head>
      <body
        className="font-sans antialiased text-slate-800 min-h-screen relative"
      >
        <GlobalBackground />
        {/* Anti-Scale Overlay Warning: Desktop only (>= 1024px) when zoomed in */}
        <div className="anti-scale-overlay fixed inset-0 z-[9999] bg-[#FFE8E0] text-[#543323] flex-col items-center justify-center p-8 text-center">
            <h1 className="text-[40px] font-arbutus tracking-tight mb-4">Skala Layar Terlalu Besar</h1>
            <p className="text-xl max-w-2xl font-sans leading-relaxed">
                Situs ini tidak didukung dalam ukuran atau skala layar ini. Silahkan mengecilkan skala browser (Zoom Out) dengan menekan <br/><br/>
                <span className="inline-block px-4 py-2 bg-white rounded-md border-2 border-[#E89A81] shadow-sm font-bold text-2xl tracking-widest">CTRL <span className="mx-2 font-normal text-lg">+</span> -</span>
            </p>
        </div>

        {children}
      </body>
    </html>
  );
}
