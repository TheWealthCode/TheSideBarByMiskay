"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { makeBurgerState, type BurgerState } from "./BurgerScene";
import { waLink } from "@/lib/whatsapp";

const BurgerScene = dynamic(() => import("./BurgerScene"), { ssr: false });

const STAGES = [
  { n: "01", title: "Slow-cooked short ribs", body: "Tender, shredded beef short ribs cooked down in a rich, savoury glaze.", side: "left" },
  { n: "02", title: "Creamy coleslaw", body: "Creamy shredded cabbage slaw layered on top for crunch.", side: "right" },
  { n: "03", title: "Melted cheese", body: "Gooey melted cheese folded over the warm meat.", side: "left" },
  { n: "04", title: "Soft brioche bun", body: "A pillowy brioche-style bun holding the fillings.", side: "right" },
  { n: "05", title: "French fries", body: "Served on the side as an accompaniment.", side: "left" },
] as const;

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Static version: used for reduced-motion visitors, devices without WebGL, and if the GPU context is lost. */
function StaticStack({ whatsapp, businessName }: { whatsapp: string; businessName: string }) {
  return (
    <section className="container-x py-20" aria-labelledby="burger-static">
      <p className="text-sm uppercase tracking-[0.3em] text-sage">New on the menu</p>
      <h2 id="burger-static" className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Short Rib Messy Burger</h2>
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {STAGES.map((s) => (
          <li key={s.n} className="glass rounded-2xl p-5">
            <span className="font-display text-3xl text-sage">{s.n}</span>
            <h3 className="mt-2 font-display text-2xl font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-cream/70">{s.body}</p>
          </li>
        ))}
      </ol>
      <BurgerCta whatsapp={whatsapp} businessName={businessName} />
    </section>
  );
}

function BurgerCta({ whatsapp, businessName }: { whatsapp: string; businessName: string }) {
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <a className="btn btn-primary" href={waLink(whatsapp, `Hi ${businessName}! I'd like to know about the Short Rib Messy Burger.`)} target="_blank" rel="noopener noreferrer">
        Ask about it on WhatsApp
      </a>
      <Link className="btn btn-ghost" href="/menu">See the full menu</Link>
    </div>
  );
}

export default function BurgerScroll({ whatsapp, businessName }: { whatsapp: string; businessName: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const state = useRef<BurgerState>(makeBurgerState());
  const [mode, setMode] = useState<"pending" | "3d" | "static">("pending");
  const [mobile, setMobile] = useState(false);
  const [visible, setVisible] = useState(true);
  const [current, setCurrent] = useState(0);

  // Decide 3D vs static once on the client.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMobile(window.matchMedia("(max-width: 767px)").matches);
    setMode(!reduce && webglOk() ? "3d" : "static");
  }, []);

  // Pause rendering when the section is off-screen (saves battery).
  useEffect(() => {
    if (mode !== "3d" || !wrap.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    io.observe(wrap.current);
    return () => io.disconnect();
  }, [mode]);

  // The scroll-scrubbed keyframes. GSAP animates plain numbers; the R3F loop applies them.
  useEffect(() => {
    if (mode !== "3d" || !wrap.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const S = state.current;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: wrap.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.7,
          onUpdate: (self) => setCurrent(Math.min(5, Math.floor(self.progress * 6.2 / 1))),
        },
      });
      const drop = (v: BurgerState["rib"], at: number, o: { from?: number; ease?: string; r?: number } = {}) =>
        tl.fromTo(v, { y: o.from ?? 5, s: 0.55, r: o.r ?? -1.2, a: 1 }, { y: 0, s: 1, r: 0, duration: 0.9, ease: o.ease ?? "power3.out", immediateRender: true }, at);

      // layers fall in, in the order they appear on the menu
      drop(S.rib, 0.6);
      drop(S.slaw, 1.6, { r: 1.2 });
      drop(S.cheese, 2.6, { ease: "back.out(0.7)", r: -0.6 });
      tl.fromTo(S, { melt: 0 }, { melt: 1, duration: 1.0, ease: "power1.inOut" }, 2.8);
      drop(S.top, 3.6, { from: 5.5, ease: "power3.in", r: 0.8 });
      tl.to(S, { squash: 0.93, duration: 0.12, ease: "power2.out" }, 4.45).to(S, { squash: 1, duration: 0.4, ease: "elastic.out(1,0.45)" }, 4.57);
      tl.fromTo(S.fries, { x: 12, r: 0.9, a: 1 }, { x: 0, r: 0, duration: 0.9, ease: "power3.out" }, 4.7);

      // spin, camera, steam and background run the whole length
      tl.to(S, { spin: Math.PI * 2, duration: 5.3, ease: "none" }, 0);
      tl.to(S.cam, { az: 0.55, dist: 6.4, duration: 4.6, ease: "none" }, 0);
      tl.to(S.cam, { x: 1.2, dist: 9.4, el: 0.27, y: 0.9, duration: 1.0, ease: "power2.inOut" }, 4.7);
      tl.fromTo(S, { steam: 0 }, { steam: 1, duration: 0.6 }, 0.7).to(S, { steam: 0.35, duration: 1.2 }, 4.2);
      tl.fromTo(S, { bg: 0 }, { bg: 1, duration: 6.2, ease: "none" }, 0);

      // copy for each stage fades in and out with its layer
      const blocks = gsap.utils.toArray<HTMLElement>("[data-stage]");
      blocks.forEach((el, i) => {
        const at = [0.7, 1.7, 2.7, 3.7, 4.8][i] ?? 0;
        tl.fromTo(el, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out" }, at);
        if (i < blocks.length - 1) tl.to(el, { autoAlpha: 0, y: -30, duration: 0.3, ease: "power2.in" }, at + 0.75);
      });
      tl.to("[data-intro]", { autoAlpha: 0, y: -40, duration: 0.4, ease: "power2.in" }, 0.25);
      tl.fromTo("[data-finale]", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 5.55);
      tl.to({}, { duration: 0.3 }, 5.9); // hold the last frame
    }, wrap);
    return () => ctx.revert();
  }, [mode]);

  const jump = useCallback((i: number) => {
    const el = wrap.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const range = el.offsetHeight - window.innerHeight;
    const y = top + (([0.7, 1.7, 2.7, 3.7, 4.8][i] ?? 0) + 0.5) / 6.2 * range;
    const lenis = (window as unknown as { __lenis?: { scrollTo: (n: number) => void } }).__lenis;
    if (lenis) lenis.scrollTo(y);
    else window.scrollTo({ top: y, behavior: "smooth" });
  }, []);

  if (mode === "static") return <StaticStack whatsapp={whatsapp} businessName={businessName} />;
  if (mode === "pending") return <div className="h-[100svh]" aria-hidden="true" />;

  return (
    <section ref={wrap} className="relative h-[620vh]" aria-label="How the Short Rib Messy Burger is built">
      <div ref={stage} className="sticky top-0 h-[100svh] w-full overflow-hidden bg-ink">
        <div className="absolute inset-0">
          <BurgerScene state={state} active={visible} mobile={mobile} onLost={() => setMode("static")} />
        </div>

        {/* Screen-reader summary of the whole sequence */}
        <p className="sr-only">
          Short Rib Messy Burger: slow-cooked beef short ribs, creamy coleslaw, melted cheese and a soft brioche-style bun, with French fries on the side.
        </p>

        <div data-intro className="pointer-events-none absolute inset-x-0 top-[22%] px-6 text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-sage sm:text-sm">New on the menu</p>
          <h2 className="mt-3 font-display text-6xl font-semibold leading-[0.95] sm:text-8xl">Short Rib<br />Messy Burger</h2>
          <p className="mx-auto mt-5 max-w-md text-sm text-cream/70">Scroll to build it, one layer at a time.</p>
          <div className="mx-auto mt-6 h-10 w-6 rounded-full border border-cream/40 p-1" aria-hidden="true">
            <div className="mx-auto h-2 w-1 animate-floaty rounded-full bg-sage" />
          </div>
        </div>

        {STAGES.map((s, i) => (
          <div
            key={s.n}
            data-stage
            style={{ opacity: 0, visibility: "hidden" }}
            className={`pointer-events-none absolute bottom-[9%] max-w-sm px-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-0 ${s.side === "left" ? "left-0 sm:left-[7%]" : "right-0 text-right sm:right-[7%]"} ${i === 4 ? "sm:max-w-xs" : ""}`}
          >
            <span className="font-display text-6xl font-light text-sage/80 sm:text-8xl">{s.n}</span>
            <h3 className="font-display text-4xl font-semibold leading-none sm:text-6xl">{s.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-cream/75 sm:text-base">{s.body}</p>
          </div>
        ))}

        <div data-finale style={{ opacity: 0, visibility: "hidden" }} className="absolute inset-x-0 bottom-[7%] px-6 text-center">
          <h3 className="font-display text-4xl font-semibold sm:text-6xl">Short Rib Messy Burger</h3>
          <div className="pointer-events-auto mx-auto mt-4 flex flex-wrap justify-center gap-3">
            <a className="btn btn-primary" href={waLink(whatsapp, `Hi ${businessName}! I'd like to know about the Short Rib Messy Burger.`)} target="_blank" rel="noopener noreferrer">
              Ask about it on WhatsApp
            </a>
            <Link className="btn btn-ghost" href="/menu">See the full menu</Link>
          </div>
        </div>

        {/* progress rail */}
        <nav aria-label="Burger layers" className="absolute right-3 top-1/2 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
          {STAGES.map((s, i) => (
            <button key={s.n} onClick={() => jump(i)} aria-label={`Jump to ${s.title}`} className="group flex items-center gap-2">
              <span className={`hidden text-xs text-cream/0 transition group-hover:text-cream/70 lg:block`}>{s.title}</span>
              <span className={`block h-2.5 w-2.5 rounded-full border border-sage transition ${current >= i + 1 ? "bg-sage" : "bg-transparent"}`} />
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
