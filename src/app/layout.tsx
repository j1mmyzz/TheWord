import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TheWord",
  description: "Stock Ticker Analysis App",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
