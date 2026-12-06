import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "新楊平在地知識庫｜新楊平社區大學",
  description: "從新屋、楊梅、平鎮出發，典藏教師與學員的研究、刊物、綠活圖與地方故事。六大庫串連真實來源，讓地方知識持續生長。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body className="antialiased">{children}</body>
    </html>
  );
}
