export default function manifest() {
  return {
    name: "CrystalLab Interactive",
    short_name: "CrystalLab",
    description: "آزمایشگاه تعاملی ساختارهای بلوری FCC و BCC",
    start_url: "/",
    display: "standalone",
    background_color: "#050b16",
    theme_color: "#07101e",
    lang: "fa",
    dir: "rtl",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
