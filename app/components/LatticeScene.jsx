"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, Line, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const CORNERS = [
  [-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1],
];

const FACE_CENTERS = [
  [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
];

const FACE_DEFS = [
  { id: "front", position: [0, 0, 1], rotation: [0, 0, 0] },
  { id: "back", position: [0, 0, -1], rotation: [0, 0, 0] },
  { id: "right", position: [1, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { id: "left", position: [-1, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { id: "top", position: [0, 1, 0], rotation: [Math.PI / 2, 0, 0] },
  { id: "bottom", position: [0, -1, 0], rotation: [Math.PI / 2, 0, 0] },
];

const FCC_FACE_CORNERS = [
  [4, 5, 6, 7], [0, 1, 2, 3], [1, 3, 5, 7],
  [0, 2, 4, 6], [2, 3, 6, 7], [0, 1, 4, 5],
];

const scalePoint = (point, half, explode) => point.map((value) => value * half * explode);

function createMetalMatcap() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x / (size - 1)) * 2 - 1;
      const ny = 1 - (y / (size - 1)) * 2;
      const radiusSquared = nx * nx + ny * ny;
      const nz = Math.sqrt(Math.max(0, 1 - radiusSquared));
      const light = Math.max(0, nx * -0.34 + ny * 0.42 + nz * 0.84);
      const highlight = Math.pow(Math.max(0, nx * -0.48 + ny * 0.55 + nz * 0.68), 28);
      const rim = Math.pow(1 - nz, 2.5);
      const value = Math.min(255, 34 + light * 145 + highlight * 110 + rim * 20);
      const index = (y * size + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function AtomInstances({ positions, radius, color, onSelect, type }) {
  const meshRef = useRef(null);
  const temp = useMemo(() => new THREE.Object3D(), []);
  const matcap = useMemo(() => createMetalMatcap(), []);

  useEffect(() => () => matcap.dispose(), [matcap]);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    positions.forEach((position, index) => {
      temp.position.set(...position);
      temp.updateMatrix();
      meshRef.current.setMatrixAt(index, temp.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    meshRef.current.computeBoundingSphere();
  }, [positions, temp]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[null, null, positions.length]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.({ type, index: event.instanceId, position: positions[event.instanceId] });
      }}
    >
      <sphereGeometry args={[radius, 16, 12]} />
      <meshMatcapMaterial color={color} matcap={matcap} />
    </instancedMesh>
  );
}

function Bonds({ segments, color }) {
  const positions = useMemo(
    () => new Float32Array(segments.flatMap(([start, end]) => [...start, ...end])),
    [segments],
  );

  if (positions.length === 0) return null;

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.48} />
    </lineSegments>
  );
}

function UnitCell({ settings, onSelect }) {
  const groupRef = useRef(null);
  const half = 1.55;
  const corners = useMemo(
    () => CORNERS.map((point) => scalePoint(point, half, settings.explode)),
    [settings.explode],
  );
  const centers = useMemo(() => {
    if (settings.structure === "FCC") {
      return FACE_CENTERS.map((point) => scalePoint(point, half, settings.explode));
    }
    return [[0, 0, 0]];
  }, [settings.structure, settings.explode]);

  const bonds = useMemo(() => {
    if (!settings.showBonds) return [];
    if (settings.structure === "BCC") {
      return corners.map((corner) => [[0, 0, 0], corner]);
    }
    return FACE_CENTERS.flatMap((center, faceIndex) => {
      const start = scalePoint(center, half, settings.explode);
      return FCC_FACE_CORNERS[faceIndex].map((cornerIndex) => [start, corners[cornerIndex]]);
    });
  }, [corners, settings.explode, settings.showBonds, settings.structure]);

  useFrame((state, delta) => {
    if (settings.autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * settings.rotationSpeed * 0.32;
      state.invalidate();
    }
  });

  return (
    <group ref={groupRef} rotation={[0.12, -0.25, 0]}>
      {FACE_DEFS.map((face) => {
        const config = settings.faces[face.id];
        if (!config.visible) return null;
        const position = face.position.map((value) => value * half * settings.explode);
        return (
          <mesh key={face.id} position={position} rotation={face.rotation} renderOrder={-1}>
            <planeGeometry args={[half * 2, half * 2]} />
            <meshBasicMaterial
              color={config.color}
              transparent
              opacity={settings.faceOpacity}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      <mesh scale={settings.explode}>
        <boxGeometry args={[half * 2, half * 2, half * 2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color="#a8dfff" threshold={15} lineWidth={1.2} />
      </mesh>

      <Bonds
        segments={bonds}
        color={settings.structure === "FCC" ? "#86dcff" : "#c4a8ff"}
      />

      <AtomInstances
        positions={corners}
        radius={settings.atomRadius}
        color={settings.material.color}
        onSelect={onSelect}
        type="corner"
      />
      <AtomInstances
        positions={centers}
        radius={settings.atomRadius * 1.05}
        color={settings.material.accent}
        onSelect={onSelect}
        type={settings.structure === "FCC" ? "face" : "body"}
      />
    </group>
  );
}

function ThreeDrawingLayer({ drawing }) {
  const planeRef = useRef(null);
  const activeStroke = useRef(null);
  const [liveStroke, setLiveStroke] = useState(null);
  const { camera } = useThree();
  const direction = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    if (!drawing.enabled || !planeRef.current) return;
    camera.getWorldDirection(direction);
    planeRef.current.position.copy(camera.position).addScaledVector(direction, 6);
    planeRef.current.quaternion.copy(camera.quaternion);
  });

  const eraseAt = (point) => {
    const threshold = 0.12 + drawing.size * 0.025;
    const match = [...drawing.strokes].reverse().find((stroke) => stroke.points.some((value) => new THREE.Vector3(...value).distanceTo(point) < threshold));
    if (match) drawing.onErase(match.id);
  };

  const start = (event) => {
    if (!drawing.enabled) return;
    event.stopPropagation();
    if (drawing.tool === "eraser") {
      eraseAt(event.point);
      return;
    }
    event.target.setPointerCapture(event.pointerId);
    activeStroke.current = {
      id: `${Date.now()}-${Math.random()}`,
      tool: drawing.tool,
      color: drawing.color,
      size: drawing.size,
      points: [event.point.toArray()],
    };
    setLiveStroke(activeStroke.current);
  };

  const move = (event) => {
    if (drawing.tool === "eraser" && event.buttons > 0) {
      event.stopPropagation();
      eraseAt(event.point);
      return;
    }
    if (!activeStroke.current) return;
    event.stopPropagation();
    const previous = new THREE.Vector3(...activeStroke.current.points.at(-1));
    if (previous.distanceTo(event.point) < 0.025) return;
    activeStroke.current = { ...activeStroke.current, points: [...activeStroke.current.points, event.point.toArray()] };
    setLiveStroke(activeStroke.current);
  };

  const finish = (event) => {
    if (!activeStroke.current) return;
    event.stopPropagation();
    event.target.releasePointerCapture(event.pointerId);
    drawing.onStrokeComplete(activeStroke.current);
    activeStroke.current = null;
    setLiveStroke(null);
  };

  const visibleStrokes = liveStroke ? [...drawing.strokes, liveStroke] : drawing.strokes;

  return (
    <>
      {visibleStrokes.map((stroke) => {
        const points = stroke.points.length === 1 ? [stroke.points[0], stroke.points[0].map((value, index) => value + (index === 0 ? 0.001 : 0))] : stroke.points;
        return <Line key={stroke.id} points={points} color={stroke.color} lineWidth={stroke.tool === "highlighter" ? stroke.size * 1.35 : stroke.size * 0.62} transparent opacity={stroke.tool === "highlighter" ? 0.38 : 1} depthTest={false} renderOrder={100} />;
      })}
      {drawing.enabled ? (
        <mesh ref={planeRef} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} renderOrder={101}>
          <planeGeometry args={[18, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} depthTest={false} />
        </mesh>
      ) : null}
    </>
  );
}

function Scene({ settings, resetSignal, onSelect, drawing3d }) {
  const controlsRef = useRef(null);

  useEffect(() => {
    if (!controlsRef.current) return;
    controlsRef.current.reset();
  }, [resetSignal]);

  return (
    <>
      <color attach="background" args={["#020304"]} />
      <PerspectiveCamera makeDefault position={[5.7, 4.4, 6.3]} fov={38} />

      <UnitCell settings={settings} onSelect={onSelect} />
      <ThreeDrawingLayer drawing={drawing3d} />

      {settings.showGrid ? (
        <gridHelper args={[12, 16, "#446b91", "#23334d"]} position={[0, -2.35, 0]} />
      ) : null}
      {settings.showAxes ? <axesHelper args={[2.8]} position={[-2.3, -2.25, -2.3]} /> : null}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={!drawing3d.enabled}
        enableDamping
        dampingFactor={0.07}
        minDistance={4.5}
        maxDistance={12}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI - 0.2}
      />
    </>
  );
}

export default function LatticeScene({ settings, resetSignal, onSelect, drawing3d }) {
  const pixelRatio = typeof window !== "undefined"
    ? Math.min(window.devicePixelRatio || 1, window.innerWidth >= 900 ? 1.5 : 1.25)
    : 1;

  return (
    <Canvas
      dpr={pixelRatio}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
      }}
      frameloop="demand"
      onPointerMissed={() => onSelect?.(null)}
    >
      <Scene settings={settings} resetSignal={resetSignal} onSelect={onSelect} drawing3d={drawing3d} />
    </Canvas>
  );
}
