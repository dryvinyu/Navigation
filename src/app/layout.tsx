import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IOU Navigation Portal",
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
