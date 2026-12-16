"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Atom, Box, ChevronDown, CircleGauge, Eraser, Eye, EyeOff, Grid3X3, Highlighter, MousePointer2, Paintbrush, Pause, Pencil, Play, RefreshCcw, Rotate3D, Sparkles, Trash2, Undo2 } from "lucide-react";

const LatticeScene = dynamic(() => import("./LatticeScene"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-xs text-slate-500"><span className="size-10 animate-spin rounded-full border border-slate-700 border-t-cyan-300" /><p>در حال آماده‌سازی شبکه بلوری…</p></div>,
});

const MATERIALS = {
  gold: { name: "طلا", symbol: "Au", color: "#f4c85f", accent: "#fff0a9" },
  silver: { name: "نقره", symbol: "Ag", color: "#c9d4df", accent: "#f4fbff" },
  copper: { name: "مس", symbol: "Cu", color: "#d47a4f", accent: "#ffc09a" },
  aluminum: { name: "آلومینیوم", symbol: "Al", color: "#aab8c7", accent: "#e2eff9" },
  iron: { name: "آهن", symbol: "Fe", color: "#8291a3", accent: "#c5d0dd" },
  tungsten: { name: "تنگستن", symbol: "W", color: "#69758a", accent: "#b7c0d1" },
};

const FACE_LABELS = { front: "جلو", back: "پشت", right: "راست", left: "چپ", top: "بالا", bottom: "پایین" };
const FACE_COLORS = { front: "#4aa8ff", back: "#896cff", right: "#2dd4bf", left: "#f472b6", top: "#60a5fa", bottom: "#a78bfa" };
const STRUCTURE_INFO = { FCC: { atoms: "۴", coordination: "۱۲", apf: "۷۴٪" }, BCC: { atoms: "۲", coordination: "۸", apf: "۶۸٪" } };
const PAINT_COLORS = ["#ffffff", "#67e8f9", "#facc15", "#fb7185", "#a78bfa", "#4ade80"];
const createFaces = () => Object.fromEntries(Object.entries(FACE_COLORS).map(([id, color]) => [id, { visible: true, color }]));
const buttonBase = "grid place-items-center rounded-xl border border-white/10 bg-white/[0.035] text-slate-400 transition-colors hover:border-cyan-300/30 hover:bg-cyan-300/[0.08] hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";
const fieldBase = "border border-white/10 bg-black/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)]";

function drawStroke(context, stroke, width, height) {
  if (!stroke.points.length) return;
  const points = stroke.points.map(([x, y]) => [x * width, y * height]);
  const strokeWidth = stroke.tool === "highlighter" ? stroke.size * 2.6 : stroke.tool === "eraser" ? stroke.size * 3 : stroke.size;
  context.save();
  context.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
  context.globalAlpha = stroke.tool === "highlighter" ? 0.32 : 1;
  context.strokeStyle = stroke.color;
  context.fillStyle = stroke.color;
  context.lineWidth = strokeWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(...points[0]);
  points.slice(1).forEach((point) => context.lineTo(...point));
  if (points.length === 1) {
    context.arc(points[0][0], points[0][1], strokeWidth / 2, 0, Math.PI * 2);
    context.fill();
  } else context.stroke();
  context.restore();
}

function DrawingOverlay({ enabled, tool, color, size, strokes, onComplete }) {
  const canvasRef = useRef(null);
  const activeStroke = useRef(null);
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = canvas.width / Math.max(width, 1);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    strokes.forEach((stroke) => drawStroke(context, stroke, width, height));
  }, [strokes]);

  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      redraw();
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [redraw]);

  useEffect(redraw, [redraw]);
  const getPoint = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
  };
  const start = (event) => {
    if (!enabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    activeStroke.current = { id: `${Date.now()}-${Math.random()}`, tool, color, size, points: [getPoint(event)] };
  };
  const move = (event) => {
    if (!activeStroke.current) return;
    const canvas = canvasRef.current;
    const nextPoint = getPoint(event);
    const previousPoint = activeStroke.current.points.at(-1);
    activeStroke.current.points.push(nextPoint);
    drawStroke(canvas.getContext("2d"), { ...activeStroke.current, points: [previousPoint, nextPoint] }, canvas.clientWidth, canvas.clientHeight);
  };
  const finish = (event) => {
    if (!activeStroke.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onComplete(activeStroke.current);
    activeStroke.current = null;
  };

  return <canvas ref={canvasRef} className={`fixed inset-0 z-20 size-full touch-none ${enabled ? "pointer-events-auto cursor-crosshair" : "pointer-events-none"}`} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} aria-label="صفحه نقاشی آموزشی" />;
}

function Toggle({ checked, onChange, label, icon: Icon }) {
  return <button type="button" className={`flex w-full items-center justify-between rounded-xl p-3 text-xs ${fieldBase} ${checked ? "border-cyan-300/25 bg-cyan-300/[0.06]" : ""}`} onClick={() => onChange(!checked)} aria-pressed={checked}><span className="flex items-center gap-2.5">{Icon ? <Icon size={16} className="text-cyan-200" /> : null}{label}</span><span className={`flex h-[18px] w-8 rounded-full p-0.5 transition-colors ${checked ? "bg-cyan-700" : "bg-slate-700"}`}><span className={`size-3.5 rounded-full transition-transform ${checked ? "translate-x-0 bg-cyan-100" : "-translate-x-3.5 bg-slate-400"}`} /></span></button>;
}

function RangeControl({ label, value, min, max, step, onChange, suffix = "" }) {
  return <label className="grid gap-2.5"><span className="flex items-center justify-between text-[11px] text-slate-400"><b className="font-medium text-slate-300">{label}</b><output className="min-w-12 text-left text-cyan-200" dir="ltr">{value}{suffix}</output></span><input className="h-1 w-full appearance-none rounded-full bg-white/10 accent-cyan-300" type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function ToolButton({ active, onClick, icon: Icon, label }) {
  return <button type="button" className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-[10px] transition-colors ${active ? "border-cyan-300/50 bg-cyan-300/10 text-cyan-100" : "border-white/10 bg-black/20 text-slate-400"}`} onClick={onClick}><Icon size={15} />{label}</button>;
}

export default function CrystalStudio() {
  const [structure, setStructure] = useState("FCC");
  const [materialKey, setMaterialKey] = useState("gold");
  const [autoRotate, setAutoRotate] = useState(false);
  const [rotationSpeed, setRotationSpeed] = useState(1);
  const [atomRadius, setAtomRadius] = useState(0.39);
  const [explode, setExplode] = useState(1);
  const [faceOpacity, setFaceOpacity] = useState(0.12);
  const [showBonds, setShowBonds] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(false);
  const [faces, setFaces] = useState(createFaces);
  const [activePanel, setActivePanel] = useState("structure");
  const [resetSignal, setResetSignal] = useState(0);
  const [selectedAtom, setSelectedAtom] = useState(null);
  const [paintMode, setPaintMode] = useState("screen");
  const [paintingEnabled, setPaintingEnabled] = useState(false);
  const [paintTool, setPaintTool] = useState("pen");
  const [paintColor, setPaintColor] = useState("#67e8f9");
  const [paintSize, setPaintSize] = useState(5);
  const [screenStrokes, setScreenStrokes] = useState([]);
  const [spaceStrokes, setSpaceStrokes] = useState([]);
  const info = STRUCTURE_INFO[structure];
  const material = MATERIALS[materialKey];
  const settings = useMemo(() => ({ structure, material, autoRotate, rotationSpeed, atomRadius, explode, faceOpacity, showBonds, showGrid, showAxes, faces }), [structure, material, autoRotate, rotationSpeed, atomRadius, explode, faceOpacity, showBonds, showGrid, showAxes, faces]);
  const drawing3d = useMemo(() => ({ enabled: paintingEnabled && paintMode === "space", tool: paintTool, color: paintColor, size: paintSize, strokes: spaceStrokes, onStrokeComplete: (stroke) => setSpaceStrokes((current) => [...current, stroke]), onErase: (id) => setSpaceStrokes((current) => current.filter((stroke) => stroke.id !== id)) }), [paintingEnabled, paintMode, paintTool, paintColor, paintSize, spaceStrokes]);

  const updateFace = (id, patch) => setFaces((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  const openPanel = (panel) => { setActivePanel(panel); if (panel !== "paint") setPaintingEnabled(false); };
  const resetAll = () => {
    setStructure("FCC"); setMaterialKey("gold"); setActivePanel("structure"); setAutoRotate(false); setRotationSpeed(1); setAtomRadius(0.39); setExplode(1); setFaceOpacity(0.12); setShowBonds(true); setShowGrid(true); setShowAxes(false); setFaces(createFaces()); setSelectedAtom(null); setPaintingEnabled(false); setScreenStrokes([]); setSpaceStrokes([]); setResetSignal((value) => value + 1);
  };
  const undoPaint = () => paintMode === "screen" ? setScreenStrokes((current) => current.slice(0, -1)) : setSpaceStrokes((current) => current.slice(0, -1));
  const clearPaint = () => paintMode === "screen" ? setScreenStrokes([]) : setSpaceStrokes([]);
  const activeStrokeCount = paintMode === "screen" ? screenStrokes.length : spaceStrokes.length;

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#010203]" dir="rtl">
      <div className="absolute inset-0 touch-none"><LatticeScene settings={settings} resetSignal={resetSignal} onSelect={setSelectedAtom} drawing3d={drawing3d} /></div>
      <DrawingOverlay enabled={paintingEnabled && paintMode === "screen"} tool={paintTool} color={paintColor} size={paintSize} strokes={screenStrokes} onComplete={(stroke) => setScreenStrokes((current) => [...current, stroke])} />

      {selectedAtom ? <div className="absolute bottom-6 left-7 z-20 flex w-56 items-center gap-2.5 rounded-xl border border-white/15 bg-[#080b0d]/90 p-2.5 shadow-2xl max-[700px]:bottom-[calc(min(48dvh,430px)+24px)] max-[700px]:left-auto max-[700px]:right-3.5"><span className="size-7 shrink-0 rounded-full border border-white/50" style={{ background: selectedAtom.type === "corner" ? material.color : material.accent }} /><div><b className="block text-[10px]">{selectedAtom.type === "corner" ? "اتم رأس" : selectedAtom.type === "face" ? "اتم مرکز سطح" : "اتم مرکز حجم"}</b><small className="mt-0.5 block text-[8px] text-slate-500">شماره {selectedAtom.index + 1} · {material.symbol}</small></div><button type="button" className="mr-auto text-xl text-slate-500" onClick={() => setSelectedAtom(null)} aria-label="بستن">×</button></div> : null}

      <aside className="absolute bottom-[18px] right-[18px] top-[18px] z-30 flex min-h-0 w-[min(384px,calc(100vw-36px))] flex-col overflow-hidden rounded-[22px] border border-white/20 bg-[#0a0d10]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.17),0_28px_80px_rgba(0,0,0,0.48)] max-[700px]:bottom-2.5 max-[700px]:left-2.5 max-[700px]:right-2.5 max-[700px]:top-auto max-[700px]:h-[min(48dvh,430px)] max-[700px]:w-auto">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(500px_180px_at_95%_-20%,rgba(179,232,255,0.13),transparent_60%),linear-gradient(110deg,rgba(255,255,255,0.06),transparent_22%)]" />
        <div className="relative z-10 flex min-h-[78px] shrink-0 items-center justify-between border-b border-white/[0.09] px-4 py-3.5 max-[700px]:min-h-[66px] max-[700px]:py-2.5"><div className="flex items-center gap-2.5 text-left" dir="ltr"><span className="grid size-10 place-items-center rounded-xl border border-cyan-200/25 bg-cyan-300/[0.08] text-cyan-100"><Atom size={20} /></span><div><h1 className="text-[17px] font-semibold tracking-tight">CrystalLab</h1><p className="mt-1 text-[9px] text-slate-500">{structure} · {material.name}</p></div></div><div className="flex gap-1.5"><button type="button" className={`${buttonBase} size-9`} onClick={() => setResetSignal((value) => value + 1)} aria-label="بازنشانی دوربین"><Rotate3D size={17} /></button><button type="button" className={`${buttonBase} size-9`} onClick={resetAll} aria-label="بازنشانی همه تنظیمات"><RefreshCcw size={17} /></button></div></div>

        <div className="relative z-10 mx-4 flex shrink-0 border-b border-white/10 pt-1" role="tablist">
          {[["structure", "ساختار"], ["faces", "سطوح"], ["display", "نمایش"], ["paint", "نقاشی"]].map(([id, label]) => <button type="button" key={id} className={`relative flex-1 py-3 text-[11px] after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 ${activePanel === id ? "text-slate-50 after:bg-cyan-300" : "text-slate-500 after:bg-transparent"}`} onClick={() => openPanel(id)} role="tab">{label}</button>)}
        </div>

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 [scrollbar-color:#334155_transparent] [scrollbar-width:thin]">
          {activePanel === "structure" ? <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-2">{Object.keys(STRUCTURE_INFO).map((key) => <button type="button" key={key} className={`rounded-xl border p-2.5 ${structure === key ? "border-cyan-300/40 bg-cyan-300/[0.09] text-slate-50" : "border-white/10 bg-black/25 text-slate-500"}`} onClick={() => { setStructure(key); setSelectedAtom(null); }}><span className="block text-lg font-bold" dir="ltr">{key}</span><small className="mt-0.5 block text-[9px]">{key === "FCC" ? "مرکز سطح" : "مرکز حجم"}</small></button>)}</div>
            <label><span className="mb-1.5 block text-[10px] text-slate-500">جنس فلز</span><div className={`relative flex items-center rounded-xl ${fieldBase}`}><span className="absolute right-3 size-3 rounded-full border border-white/40" style={{ background: material.color }} /><select className="w-full appearance-none bg-transparent py-2.5 pl-8 pr-9 text-xs outline-none" value={materialKey} onChange={(event) => setMaterialKey(event.target.value)}>{Object.entries(MATERIALS).map(([key, item]) => <option className="bg-slate-950" key={key} value={key}>{item.name} — {item.symbol}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute left-3 text-slate-500" /></div></label>
            <RangeControl label="شعاع اتم" value={atomRadius} min={0.2} max={0.58} step={0.01} onChange={setAtomRadius} /><RangeControl label="فاصله شبکه" value={explode} min={0.82} max={1.65} step={0.01} onChange={setExplode} suffix="×" /><RangeControl label="سرعت چرخش" value={rotationSpeed} min={0.2} max={2.5} step={0.1} onChange={setRotationSpeed} suffix="×" />
            <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-300/30 bg-cyan-300/[0.08] text-xs" onClick={() => setAutoRotate((value) => !value)}>{autoRotate ? <Pause size={18} /> : <Play size={18} />}{autoRotate ? "توقف چرخش" : "شروع چرخش"}</button>
          </div> : null}

          {activePanel === "faces" ? <div className="grid gap-4"><RangeControl label="شفافیت سطوح" value={faceOpacity} min={0.03} max={0.42} step={0.01} onChange={setFaceOpacity} /><p className="text-[10px] leading-5 text-slate-500">هر سطح را جداگانه روشن، خاموش یا رنگ‌آمیزی کنید.</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Object.entries(FACE_LABELS).map(([id, label]) => <div className={`flex items-center justify-between gap-1 rounded-xl border p-2 ${faces[id].visible ? "border-cyan-300/25 bg-cyan-300/[0.04]" : "border-white/10 bg-black/20 opacity-50"}`} key={id}><button type="button" className="flex min-w-0 items-center gap-1.5 text-[10px]" onClick={() => updateFace(id, { visible: !faces[id].visible })}>{faces[id].visible ? <Eye size={14} /> : <EyeOff size={14} />}<span>{label}</span></button><label className="relative size-5 shrink-0 overflow-hidden rounded-full border border-white/40"><input className="absolute inset-0 opacity-0" type="color" value={faces[id].color} onChange={(event) => updateFace(id, { color: event.target.value })} /><span className="block size-full" style={{ background: faces[id].color }} /></label></div>)}</div></div> : null}

          {activePanel === "display" ? <div className="grid gap-3"><Toggle checked={showBonds} onChange={setShowBonds} label="پیوندهای هندسی" icon={Sparkles} /><Toggle checked={showGrid} onChange={setShowGrid} label="شبکه مرجع" icon={Grid3X3} /><Toggle checked={showAxes} onChange={setShowAxes} label="محورهای مختصات" icon={Rotate3D} /><Toggle checked={autoRotate} onChange={setAutoRotate} label="چرخش خودکار" icon={CircleGauge} /><div className="mt-1 flex items-start gap-2.5 border-t border-white/10 pt-3 text-slate-300"><Box size={18} className="shrink-0 text-cyan-200" /><p><b className="block text-[11px]">کنترل مدل</b><span className="mt-1 block text-[9px] leading-4 text-slate-500">برای چرخش بکشید، برای بزرگ‌نمایی اسکرول کنید و روی هر اتم بزنید.</span></p></div></div> : null}

          {activePanel === "paint" ? <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-2"><button type="button" className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-[11px] ${paintMode === "screen" ? "border-cyan-300/50 bg-cyan-300/10 text-cyan-100" : "border-white/10 bg-black/20 text-slate-400"}`} onClick={() => setPaintMode("screen")}><Pencil size={16} />نقاشی معمولی</button><button type="button" className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-[11px] ${paintMode === "space" ? "border-cyan-300/50 bg-cyan-300/10 text-cyan-100" : "border-white/10 bg-black/20 text-slate-400"}`} onClick={() => setPaintMode("space")}><Rotate3D size={16} />نقاشی سه‌بعدی</button></div>
            <button type="button" className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border text-xs ${paintingEnabled ? "border-rose-300/40 bg-rose-300/10 text-rose-100" : "border-cyan-300/35 bg-cyan-300/[0.08] text-cyan-100"}`} onClick={() => setPaintingEnabled((value) => !value)}>{paintingEnabled ? <MousePointer2 size={17} /> : <Paintbrush size={17} />}{paintingEnabled ? "پایان نقاشی" : "شروع نقاشی"}</button>
            <div><span className="mb-2 block text-[10px] text-slate-500">ابزار</span><div className="grid grid-cols-3 gap-2"><ToolButton active={paintTool === "pen"} onClick={() => setPaintTool("pen")} icon={Pencil} label="قلم" /><ToolButton active={paintTool === "highlighter"} onClick={() => setPaintTool("highlighter")} icon={Highlighter} label="ماژیک" /><ToolButton active={paintTool === "eraser"} onClick={() => setPaintTool("eraser")} icon={Eraser} label="پاک‌کن" /></div></div>
            <div><span className="mb-2 block text-[10px] text-slate-500">رنگ</span><div className="flex items-center gap-2">{PAINT_COLORS.map((color) => <button type="button" key={color} className={`size-7 rounded-full border-2 transition-transform ${paintColor === color ? "scale-110 border-white" : "border-white/20"}`} style={{ background: color }} onClick={() => setPaintColor(color)} aria-label={`انتخاب رنگ ${color}`} />)}<label className="relative size-7 overflow-hidden rounded-full border-2 border-white/20 bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"><input className="absolute inset-0 opacity-0" type="color" value={paintColor} onChange={(event) => setPaintColor(event.target.value)} /></label></div></div>
            <RangeControl label="ضخامت قلم" value={paintSize} min={2} max={18} step={1} onChange={setPaintSize} />
            <div className="grid grid-cols-2 gap-2"><button type="button" disabled={!activeStrokeCount} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/20 py-2.5 text-[10px] disabled:opacity-35" onClick={undoPaint}><Undo2 size={15} />بازگشت</button><button type="button" disabled={!activeStrokeCount} className="flex items-center justify-center gap-2 rounded-xl border border-rose-300/15 bg-rose-300/[0.04] py-2.5 text-[10px] text-rose-200 disabled:opacity-35" onClick={clearPaint}><Trash2 size={15} />پاک کردن همه</button></div>
            <p className="rounded-xl border border-white/[0.08] bg-black/20 p-3 text-[9px] leading-5 text-slate-500">{paintMode === "screen" ? "نقاشی معمولی روی صفحه ثابت می‌ماند و با حرکت مدل جابه‌جا نمی‌شود." : "نقاشی سه‌بعدی داخل فضای مدل می‌ماند و با چرخاندن دوربین از زاویه‌های مختلف دیده می‌شود."}</p>
          </div> : null}
        </div>

        <div className="relative z-10 flex min-h-16 shrink-0 items-center border-t border-white/[0.09] bg-black/15">{[["اتم", info.atoms], ["همسایگی", info.coordination], ["فشردگی", info.apf]].map(([label, value]) => <div className="flex-1 border-l border-white/[0.075] px-3 py-2.5 last:border-l-0" key={label}><span className="block text-[8px] text-slate-600">{label}</span><strong className="mt-0.5 block text-sm text-cyan-50">{value}</strong></div>)}</div>
      </aside>
    </main>
  );
}
