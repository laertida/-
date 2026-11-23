import { SelectionProvider } from "@context/selection.context";
import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono } from "next/font/google";
import "./globals.css";

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  adjustFontFallback: false,
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${atkinsonMono.className} h-full antialiased`}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>chrono-viewer</title>
      </head>
      <body className="min-h-full">
        <SelectionProvider>
          {children}
        </SelectionProvider>
      </body>
    </html>
  );
}
