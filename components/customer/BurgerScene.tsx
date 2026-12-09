"use client";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { bgFrag, bgVert, cheeseFrag, cheeseVert, steamFrag, steamVert } from "./shaders";

export const MODEL_URL = "/models/short-rib-messy-burger.glb";

/** One animated layer: GSAP writes these numbers, the render loop applies them. */
export interface LayerState {
  y: number;
  s: number;
  r: number;
  a: number;
  x: number;
}
export interface BurgerState {
  bun: LayerState;
  rib: LayerState;
  slaw: LayerState;
  cheese: LayerState;
  top: LayerState;
  fries: LayerState;
  melt: number;
  spin: number;
  squash: number;
  steam: number;
  bg: number;
  cam: { az: number; el: number; dist: number; x: number; y: number };
}

const layer = (y = 0, s = 1, r = 0, a = 1, x = 0): LayerState => ({ y, s, r, a, x });
export function makeBurgerState(): BurgerState {
  return {
    bun: layer(0, 1, 0, 1),
    rib: layer(5, 0.55, -1.2, 0),
    slaw: layer(5, 0.55, 1.2, 0),
    cheese: layer(5, 0.7, -0.6, 0),
    top: layer(5.5, 0.9, 0.8, 0),
    fries: layer(0, 1, 0.9, 1, 12),
    melt: 0,
    spin: 0,
    squash: 1,
    steam: 0,
    bg: 0,
    cam: { az: -0.55, el: 0.2, dist: 7.6, x: 0, y: 0.95 },
  };
}

const apply = (g: THREE.Object3D, v: LayerState) => {
  g.visible = v.a > 0.002;
  g.position.set(v.x, v.y, 0);
  g.scale.setScalar(Math.max(v.s, 0.001));
  g.rotation.y = v.r;
};

function Burger({ state, mobile }: { state: MutableRefObject<BurgerState>; mobile: boolean }) {
  const gltf = useGLTF(MODEL_URL, false);

  const rig = useMemo(() => {
    const src = gltf.scene.clone(true);
    const mesh = (n: string) => src.getObjectByName(n) as THREE.Mesh | undefined;
    const wrap = (...names: string[]) => {
      const g = new THREE.Group();
      for (const n of names) {
        const m = mesh(n);
        if (m) {
          m.removeFromParent();
          g.add(m);
        }
      }
      return g;
    };

    // Materials: GLB vertex colours drive the look; glaze + melt get extra treatment.
    const ribMesh = mesh("short_rib");
    if (ribMesh) {
      const old = ribMesh.material as THREE.MeshStandardMaterial;
      ribMesh.material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25, side: old.side });
    }
    const topMesh = mesh("bun_top");
    if (topMesh) {
      const old = topMesh.material as THREE.MeshStandardMaterial;
      topMesh.material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4, side: old.side });
    }
    const cheeseUniforms = { uTime: { value: 0 }, uMelt: { value: 0 }, uLightDir: { value: new THREE.Vector3(0.4, 0.8, 0.45) } };
    const cheeseMesh = mesh("cheese");
    if (cheeseMesh) {
      cheeseMesh.material = new THREE.ShaderMaterial({ vertexShader: cheeseVert, fragmentShader: cheeseFrag, uniforms: cheeseUniforms, vertexColors: true, side: THREE.DoubleSide });
    }

    const root = new THREE.Group(); // spins + squashes
    const L = {
      bun: wrap("bun_bottom"),
      rib: wrap("short_rib"),
      slaw: wrap("coleslaw"),
      cheese: wrap("cheese"),
      top: wrap("bun_top", "sesame"),
    };
    root.add(L.bun, L.rib, L.slaw, L.cheese, L.top);
    const fries = wrap("fries", "fries_box");
    return { root, L, fries, cheeseUniforms };
  }, [gltf.scene]);

  useFrame((st, dt) => {
    const S = state.current;
    apply(rig.L.bun, S.bun);
    apply(rig.L.rib, S.rib);
    apply(rig.L.slaw, S.slaw);
    apply(rig.L.cheese, S.cheese);
    apply(rig.L.top, S.top);
    apply(rig.fries, S.fries);
    rig.root.rotation.y = S.spin;
    rig.root.scale.set(1, S.squash, 1);

    // GLSL uniforms
    rig.cheeseUniforms.uTime.value += dt;
    rig.cheeseUniforms.uMelt.value = S.melt;
    rig.cheeseUniforms.uLightDir.value.set(0.4, 0.8, 0.45).transformDirection(st.camera.matrixWorldInverse);

    // camera rig (+ gentle pointer parallax on desktop)
    const c = S.cam;
    const px = mobile ? 0 : st.pointer.x * 0.35;
    const py = mobile ? 0 : st.pointer.y * 0.18;
    const x = c.x + c.dist * Math.sin(c.az) * Math.cos(c.el) + px;
    const y = c.y + c.dist * Math.sin(c.el) + py;
    const z = c.dist * Math.cos(c.az) * Math.cos(c.el);
    st.camera.position.lerp(new THREE.Vector3(x, y, z), 0.25);
    st.camera.lookAt(c.x, c.y, 0);
  });

  return (
    <>
      <primitive object={rig.root} />
      <primitive object={rig.fries} />
    </>
  );
}

/** Rising steam from the hot meat (GLSL point sprites). */
function Steam({ state, mobile }: { state: MutableRefObject<BurgerState>; mobile: boolean }) {
  const count = mobile ? 40 : 90;
  const { geo, uniforms } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.85;
      pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
      seed[i] = Math.random();
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return { geo: g, uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uBaseY: { value: 0.9 }, uPixelRatio: { value: 1 } } };
  }, [count]);
  useFrame((st, dt) => {
    uniforms.uTime.value += dt;
    uniforms.uIntensity.value = state.current.steam;
    uniforms.uPixelRatio.value = st.gl.getPixelRatio();
    // steam rises from wherever the top of the stack currently is
    const S = state.current;
    uniforms.uBaseY.value = S.top.y < 0.5 ? 1.9 : S.cheese.y < 0.5 ? 1.15 : S.slaw.y < 0.5 ? 0.95 : 0.75;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial vertexShader={steamVert} fragmentShader={steamFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Full-screen GLSL background that shifts colour as the burger is assembled. */
function Backdrop({ state }: { state: MutableRefObject<BurgerState> }) {
  const uniforms = useMemo(() => ({ uProgress: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } }), []);
  useFrame((st, dt) => {
    uniforms.uProgress.value = state.current.bg;
    uniforms.uTime.value += dt;
    st.gl.getSize(uniforms.uRes.value);
  });
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial vertexShader={bgVert} fragmentShader={bgFrag} uniforms={uniforms} depthWrite={false} depthTest={false} />
    </mesh>
  );
}

export default function BurgerScene({ state, active, mobile, onLost }: { state: MutableRefObject<BurgerState>; active: boolean; mobile: boolean; onLost: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const lost = (e: Event) => {
      e.preventDefault();
      onLost();
    };
    el.addEventListener("webglcontextlost", lost);
    return () => el.removeEventListener("webglcontextlost", lost);
  }, [onLost]);

  return (
    <Canvas
      ref={canvasRef}
      frameloop={active ? "always" : "never"}
      dpr={mobile ? [1, 1.5] : [1, 1.75]}
      camera={{ fov: 34, near: 0.1, far: 60, position: [-3, 2.4, 7] }}
      gl={{ antialias: !mobile, powerPreference: "high-performance", alpha: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
      }}
      aria-hidden="true"
    >
      <Backdrop state={state} />
      <hemisphereLight args={["#cfe8d8", "#2a1a0a", 0.75]} />
      <directionalLight position={[4, 6, 5]} intensity={2.4} color="#ffe2b8" />
      <directionalLight position={[-5, 2.5, -4]} intensity={1.5} color="#9fd3b0" />
      <pointLight position={[0, 1.4, 3]} intensity={6} distance={9} color="#ffb870" />
      <Burger state={state} mobile={mobile} />
      <Steam state={state} mobile={mobile} />
      <ContactShadows position={[0.9, -0.02, 0]} opacity={0.55} scale={14} blur={2.6} far={3} resolution={mobile ? 256 : 512} color="#000000" />
    </Canvas>
  );
}

useGLTF.preload(MODEL_URL, false);
