import type { ReactNode } from "react";

import "@fontsource-variable/inter/index.css";

import "./globals.css";

export const metadata = {
  title: "IMS · Branch inventory",

  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}