import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hao Digital 内部导航",
  description: "公司内部导航页",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
