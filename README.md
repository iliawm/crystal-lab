# CrystalLab Interactive

A Persian RTL Next.js teaching studio for exploring FCC and BCC metallic crystal structures in real time.

## Highlights

- Full-screen Three.js crystal viewer with orbit, zoom, atom selection, and optional rotation
- FCC and BCC structures with effective atom count, coordination number, and APF
- Six independently configurable cube faces
- Metal presets for gold, silver, copper, aluminum, iron, and tungsten
- Tailwind CSS controls for radius, spacing, opacity, rotation, bonds, grid, and axes
- Teacher drawing tools with pen, highlighter, eraser, colors, thickness, undo, and clear
- Screen drawing mode for fixed 2D annotations
- 3D drawing mode for annotations that remain inside the model space
- Responsive 80% glass panel for desktop and mobile
- Demand-driven WebGL rendering with instanced atoms and batched bonds

## Requirements

- Node.js 20.9 or newer
- pnpm 11 or newer

## Development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## Production

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

## Structure

- `app/components/CrystalStudio.jsx` — Tailwind interface and teacher painting tools
- `app/components/LatticeScene.jsx` — Three.js scene, crystal geometry, and 3D drawing
- `app/globals.css` — Tailwind and Vazirmatn imports
- `app/page.js` — application entry point
- `app/layout.js` — metadata and RTL document shell
- `postcss.config.mjs` — Tailwind PostCSS integration
- `next.config.mjs` — Next.js production configuration
- `pnpm-lock.yaml` — reproducible dependency lockfile

The project uses the root Next.js App Router directory. There is no `src` directory.
