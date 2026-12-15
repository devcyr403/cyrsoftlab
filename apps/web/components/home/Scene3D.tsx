"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
  type WebGLRenderer,
} from "three";
import type { Sector, Tool } from "@/lib/content/etabli";

/**
 * Ouverture 3D : téléphone pliable dont les écrans sont dessinés depuis l'état de l'établi, et formes liquides.
 * Chargée à la demande (voir HeroStage). Toutes les couleurs viennent des tokens, lues sur <html>.
 */

export interface Scene3DProps {
  sector: Sector;
  tools: Tool[];
  /** Le rendu s'arrête quand l'ouverture n'est pas à l'écran. */
  running: boolean;
  onReady: () => void;
}

const W = 2.6;
const H = 5.4;
const R = 0.38;
const D = 0.12;

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Valeur d'un token dans un mode précis, quel que soit le mode affiché (texte clair sur le bouton sombre). */
function tokenIn(theme: "jour" | "nuit", name: string): string {
  const probe = document.createElement("div");
  probe.dataset.theme = theme;
  probe.hidden = true;
  document.body.append(probe);
  const v = getComputedStyle(probe).getPropertyValue(name).trim();
  probe.remove();
  return v;
}

function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function makeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1064;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

function pill(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  x.beginPath();
  x.roundRect(a, b, w, h, r);
}

/** Dessine l'application de démonstration (écran gauche) et le plan (écran droit). */
function drawScreens(left: HTMLCanvasElement, right: HTMLCanvasElement, sector: Sector, tools: Tool[]) {
  const display = token("--font-display");
  const sans = token("--font-sans");
  const mono = token("--font-mono");
  const onEmber = token("--on-ember");

  let x = left.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 512, 1064);
  g.addColorStop(0, token("--amber"));
  g.addColorStop(0.48, token("--ember"));
  g.addColorStop(1, token("--magenta"));
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 1064);
  x.fillStyle = onEmber;
  x.strokeStyle = onEmber;
  x.font = `500 22px ${mono}`;
  x.fillText(sector.label.toUpperCase(), 40, 70);
  pill(x, 330, 40, 140, 44, 22);
  x.setLineDash([6, 5]);
  x.lineWidth = 2;
  x.stroke();
  x.setLineDash([]);
  x.fillText("[DÉMO]", 352, 70);
  x.save();
  x.translate(40, 300);
  x.rotate(-0.1);
  x.font = `800 76px ${display}`;
  let line = "";
  let y = 0;
  for (const w of sector.appTitle.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > 420 && line) {
      x.fillText(line, 0, y);
      line = w;
      y += 74;
    } else line = t;
  }
  x.fillText(line, 0, y);
  x.restore();
  sector.items.forEach((it, i) => {
    const yy = 560 + i * 96;
    pill(x, 36, yy, 440, 76, 26);
    x.globalAlpha = 0.13;
    x.fill();
    x.globalAlpha = 1;
    x.font = `600 28px ${sans}`;
    x.fillText(it.name, 64, yy + 48);
    x.font = `500 22px ${mono}`;
    x.textAlign = "right";
    x.fillText(it.meta, 450, yy + 47);
    x.textAlign = "left";
  });
  pill(x, 36, 930, 440, 84, 42);
  x.fill();
  x.fillStyle = tokenIn("nuit", "--ink");
  x.font = `600 28px ${sans}`;
  x.textAlign = "center";
  x.fillText(sector.appAction, 256, 982);
  x.textAlign = "left";

  x = right.getContext("2d")!;
  x.fillStyle = token("--bg-raised");
  x.fillRect(0, 0, 512, 1064);
  x.fillStyle = token("--ink-muted");
  x.font = `500 22px ${mono}`;
  x.fillText("VOTRE PLAN", 40, 80);
  x.fillStyle = token("--ink");
  x.font = `700 50px ${display}`;
  x.fillText(sector.planTitle, 40, 150);
  if (!tools.length) {
    x.fillStyle = token("--ink-muted");
    x.font = `400 28px ${sans}`;
    ["Posez un outil", "sur l’établi :", "il apparaît ici."].forEach((l, i) => x.fillText(l, 40, 240 + i * 40));
  }
  tools.forEach((t, i) => {
    const yy = 210 + i * 104;
    pill(x, 36, yy, 440, 84, 26);
    x.fillStyle = token("--live-wash");
    x.fill();
    x.beginPath();
    x.arc(78, yy + 42, 10, 0, Math.PI * 2);
    x.fillStyle = token("--live");
    x.fill();
    x.fillStyle = token("--ink");
    x.font = `600 30px ${sans}`;
    x.fillText(t.adds, 106, yy + 52);
  });
  x.fillStyle = token("--ink-muted");
  x.font = `500 22px ${mono}`;
  x.fillText("PROCHAINE ÉTAPE", 40, 930);
  x.fillStyle = token("--ink");
  x.font = `600 28px ${sans}`;
  x.fillText("Un échange avec l’équipe", 40, 975);
}

/** Environnement de studio chaud pour les reflets, construit une fois. */
function Studio() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, scene } = get();
    const env = new Scene();
    env.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: new Color(tokenIn("nuit", "--bg")), side: BackSide })));
    const lamp = (c: string, k: number, pos: [number, number, number], w: number, h: number) => {
      const m = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }),
      );
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    lamp(token("--ember"), 6, [8, 9, 6], 10, 6);
    lamp(token("--amber"), 4, [-9, 4, 8], 6, 8);
    lamp(token("--magenta"), 3, [2, -8, 6], 10, 3);
    const pm = new PMREMGenerator(gl as WebGLRenderer);
    const rt = pm.fromScene(env, 0.04);
    scene.environment = rt.texture;
    const key = new DirectionalLight(new Color(token("--amber")), 1.2);
    key.position.set(5, 6, 8);
    const amb = new AmbientLight(0xffffff, 0.25);
    scene.add(key, amb);
    return () => {
      scene.environment = null;
      scene.remove(key, amb);
      rt.dispose();
      pm.dispose();
      env.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as MeshBasicMaterial).dispose();
        }
      });
    };
  }, [get]);
  return null;
}

function Forge({ sector, tools, theme }: { sector: Sector; tools: Tool[]; theme: string }) {
  const phone = useRef<Group>(null);
  const leftPivot = useRef<Group>(null);
  const rightPivot = useRef<Group>(null);
  const blobRefs = useRef<(Mesh | null)[]>([]);
  const pointer = useRef({ x: 0, y: 0 });
  const anim = useRef({ open: -0.4, intro: 0 });
  const { size, camera } = useThree();

  const assets = useMemo(() => {
    const body = new ExtrudeGeometry(roundedRect(W, H, R), {
      depth: D,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 16,
    });
    body.translate(0, 0, -D / 2);
    const w2 = W - 0.22;
    const h2 = H - 0.22;
    const screen = new ShapeGeometry(roundedRect(w2, h2, R - 0.1), 16);
    const uv = screen.attributes.uv!;
    const pos = screen.attributes.position!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w2 + 0.5, pos.getY(i) / h2 + 0.5);
    const bezel = new MeshPhysicalMaterial({ metalness: 0.75, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
    const left = makeTexture();
    const right = makeTexture();
    const screenMat = (t: CanvasTexture) =>
      new MeshPhysicalMaterial({
        map: t,
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.55,
      });
    const blobGeo = new IcosahedronGeometry(1, 32);
    const blobColors = { a: new Color(), b: new Color(), c: new Color() };
    // Temps de l'animation liquide, en x : mis à jour par méthode à chaque image.
    const time = new Vector2();
    const blobMat = new MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.45 });
    blobMat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = { value: time };
      sh.uniforms.uA = { value: blobColors.a };
      sh.uniforms.uB = { value: blobColors.b };
      sh.uniforms.uC = { value: blobColors.c };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform vec2 uT;varying vec3 vP;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nfloat d=sin(position.x*2.1+uT.x)*sin(position.y*2.4+uT.x*1.3)*sin(position.z*1.8+uT.x*.8);transformed+=normal*d*.22;vP=position;",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uA;uniform vec3 uB;uniform vec3 uC;varying vec3 vP;")
        .replace(
          "vec4 diffuseColor = vec4( diffuse, opacity );",
          "float k=clamp(.4+.34*(vP.y-vP.x*.6),0.,1.);vec3 g=k>.5?mix(uB,uA,(k-.5)*2.):mix(uC,uB,k*2.);vec4 diffuseColor=vec4(g,opacity);",
        );
    };
    return {
      body,
      screen,
      bezel,
      left,
      right,
      leftMat: screenMat(left.texture),
      rightMat: screenMat(right.texture),
      blobGeo,
      blobMat,
      blobColors,
      time,
    };
  }, []);

  useEffect(
    () => () => {
      const a = assets;
      [a.body, a.screen, a.blobGeo].forEach((g) => g.dispose());
      [a.bezel, a.leftMat, a.rightMat, a.blobMat].forEach((m) => m.dispose());
      [a.left.texture, a.right.texture].forEach((t) => t.dispose());
    },
    [assets],
  );

  // Écrans et couleurs redessinés à chaque changement de plan ou de mode Jour/Nuit.
  useEffect(() => {
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive) return;
      drawScreens(assets.left.canvas, assets.right.canvas, sector, tools);
      assets.left.texture.needsUpdate = true;
      assets.right.texture.needsUpdate = true;
      assets.bezel.color.set(token("--on-ember"));
      assets.blobColors.a.set(token("--amber"));
      assets.blobColors.b.set(token("--ember"));
      assets.blobColors.c.set(token("--magenta"));
    });
    return () => {
      alive = false;
    };
  }, [assets, sector, tools, theme]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Cadrage : le téléphone ouvert tient dans l'emplacement réservé, quelle que soit sa forme.
  const persp = camera as unknown as { fov: number; position: { z: number } };
  const hh = Math.tan(((persp.fov ?? 32) * Math.PI) / 360) * persp.position.z;
  const hw = hh * (size.width / Math.max(1, size.height));
  const scale = Math.min(1, (hw * 2) / 6.4, (hh * 2) / 6.6);

  const open = Math.min(tools.length, 3) / 3;
  const blobs: [number, number, number, number][] = [
    [1.05, -2.3, 2.2, -1.5],
    [0.62, 2.9, -2.2, 0.6],
    [0.42, 2.4, 2.7, -0.8],
    [0.34, -2.4, -2.4, 0.4],
  ];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime * 1000;
    const a = anim.current;
    const p = pointer.current;
    assets.time.setX(state.clock.elapsedTime * 0.9);
    a.intro = Math.min(1, a.intro + dt * 0.7);
    const goal = 0.35 + 0.55 * open;
    a.open += (goal - a.open) * Math.min(1, dt * 3);
    const fold = (1 - Math.max(0, a.open)) * Math.PI * 0.5;
    if (leftPivot.current) leftPivot.current.rotation.y = fold;
    if (rightPivot.current) rightPivot.current.rotation.y = -fold;
    const e = 1 - Math.pow(1 - a.intro, 3);
    const ph = phone.current;
    if (ph) {
      ph.rotation.y += (p.x * 0.35 - 0.12 - ph.rotation.y) * Math.min(1, dt * 4);
      ph.rotation.x += (p.y * 0.18 + 0.05 - ph.rotation.x) * Math.min(1, dt * 4);
      ph.children.forEach((c) => (c.position.y = (1 - e) * -3 + Math.sin(t / 1600) * 0.08));
    }
    blobRefs.current.forEach((b, i) => {
      if (!b) return;
      const [s, bx, by, bz] = blobs[i]!;
      const bob = Math.sin(t / 1400 + i * 1.7) * 0.18;
      // Positions ramenées à l'échelle du cadrage : aucune forme ne sort de l'emplacement.
      const tx = (bx + (p.x * 6 - bx) * 0.09) * scale;
      const ty = (by + bob + (-p.y * 3.5 - by) * 0.09) * scale;
      b.position.x += (tx - b.position.x) * Math.min(1, dt * 2.5);
      b.position.y += (ty - b.position.y) * Math.min(1, dt * 2.5);
      b.position.z = bz;
      b.rotation.x += dt * 0.15;
      b.rotation.y += dt * 0.2;
      b.scale.setScalar(s * e * scale);
    });
  });

  const panel = (side: -1 | 1) => (
    <group ref={side < 0 ? leftPivot : rightPivot}>
      <group position={[side * (W / 2 + 0.03), 0, 0]}>
        <mesh geometry={assets.body} material={assets.bezel} />
        <mesh
          geometry={assets.screen}
          material={side < 0 ? assets.leftMat : assets.rightMat}
          position={[0, 0, D / 2 + 0.045]}
        />
      </group>
    </group>
  );

  return (
    <>
      <group ref={phone} scale={scale}>
        {panel(-1)}
        {panel(1)}
      </group>
      {blobs.map(([, x, y, z], i) => (
        <mesh
          key={i}
          ref={(m) => {
            blobRefs.current[i] = m;
          }}
          geometry={assets.blobGeo}
          material={assets.blobMat}
          position={[x, y, z]}
          scale={0}
        />
      ))}
    </>
  );
}

export default function Scene3D({ sector, tools, running, onReady }: Scene3DProps) {
  const theme = useTheme();
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.75]}
      camera={{ fov: 32, position: [0, 0, 15] }}
      gl={{ antialias: true, alpha: true }}
      frameloop={running ? "always" : "never"}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        onReady();
      }}
    >
      <Exposure value={theme === "jour" ? 0.9 : 1.1} />
      <Studio key={theme} />
      <Forge sector={sector} tools={tools} theme={theme} />
    </Canvas>
  );
}

/** Exposition du rendu, plus basse en Jour pour garder des écrans lisibles. */
function Exposure({ value }: { value: number }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    get().gl.toneMappingExposure = value;
  }, [get, value]);
  return null;
}

/** Mode Jour/Nuit courant, suivi sur l'attribut data-theme de <html>. */
function subscribeTheme(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

function useTheme(): string {
  return useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.dataset.theme ?? "nuit",
    () => "nuit",
  );
}
