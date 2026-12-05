import type { Metadata, Viewport } from "next";
import { Newsreader, Noto_Serif_Ethiopic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { DISGUISES, DEFAULT_DISGUISE } from "@/components/safety/disguise";
import { Providers } from "./providers";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});

const notoSerifEthiopic = Noto_Serif_Ethiopic({
  variable: "--font-noto-serif-ethiopic",
  subsets: ["ethiopic"],
});

const disguise = DISGUISES[DEFAULT_DISGUISE];

// Safety rule 4: the title and icon are always the disguise app, on every route.
export const metadata: Metadata = {
  title: disguise.title,
  applicationName: disguise.title,
  icons: { icon: disguise.icon },
  manifest: disguise.manifest,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${newsreader.variable} ${notoSerifEthiopic.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
