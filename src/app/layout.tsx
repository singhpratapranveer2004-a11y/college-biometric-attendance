import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AuthSessionProvider from '@/components/SessionProvider';
import PWAComponent from '@/components/PWA';

const inter = Inter({ subsets: ["latin"] });

export const viewport = {
  themeColor: "#2563eb"
};

export const metadata: Metadata = {
  title: "College Biometric Attendance System",
  description: "Secure biometric attendance management for educational institutions",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BiometricAttend"
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180" }
    ]
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthSessionProvider>
          {children}
          <PWAComponent />
        </AuthSessionProvider>
      </body>
    </html>
  );
}
