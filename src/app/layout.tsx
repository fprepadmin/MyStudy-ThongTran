import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StudyProvider } from "@/context/StudyContext";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/context/ThemeContext";
import { AppShell } from "@/components/layout/AppShell";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MyStudy — Phòng Luyện Đề & Gia Sư AI của Minh Thông",
  description:
    "Không gian luyện đề KTGK, KTCK, THPTQG cá nhân hóa với phòng thi thời gian thật, giải thích chi tiết, chuỗi học tập, mục tiêu & deadline cùng gia sư AI Lumi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased min-h-screen">
        <ThemeProvider>
          <StudyProvider>
            <AppShell>{children}</AppShell>
          </StudyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
