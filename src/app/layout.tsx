import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "DataHub Navigator",
  description: "Ask anything about your data stack. Watch the agent think.",
  icons: {
    icon: "/datahub_navigator_favicon.svg",
  },
  keywords: ["DataHub", "data lineage", "MCP", "AI agent", "data catalog"],
  openGraph: {
    title: "DataHub Navigator",
    description: "Ask anything about your data stack. Watch the agent think.",
    url: "https://your-deployed-url.vercel.app",
    siteName: "DataHub Navigator",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang='en'
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className='min-h-full flex flex-col'>{children}</body>
    </html>
  );
}
