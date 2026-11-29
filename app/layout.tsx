import { SelectionProvider } from "@context/selection.context";
import type { Metadata } from "next";
import appleTouchIcon from "@/public/apple-touch-icon.png";
import favicon32 from "@/public/favicon-32x32.png";
import favicon16 from "@/public/favicon-16x16.png";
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
        <link rel="apple-touch-icon" sizes="180x180" href={appleTouchIcon.src}/>
        <link rel="icon" type="image/png" sizes="32x32" href={favicon32.src}/>
        <link rel="icon" type="image/png" sizes="16x16" href={favicon16.src}/>
        <title>canon v.3</title>
      </head>
      <body className="min-h-full">
        <SelectionProvider>
          {children}
        </SelectionProvider>
      </body>
    </html>
  );
}
