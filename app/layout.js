import "./globals.css";

export const metadata = {
  title: "CrystalLab | آزمایشگاه تعاملی ساختارهای بلوری",
  description: "مدل سه‌بعدی و تعاملی ساختارهای فلزی FCC و BCC با کنترل کامل سلول واحد.",
  applicationName: "CrystalLab",
  keywords: ["FCC", "BCC", "crystal lattice", "Three.js", "ساختار بلوری", "علم مواد"],
};

export const viewport = {
  themeColor: "#07101e",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" className="h-full bg-[#010203]">
      <body className="h-full overflow-hidden bg-[#010203] font-sans text-slate-50 antialiased">{children}</body>
    </html>
  );
}
