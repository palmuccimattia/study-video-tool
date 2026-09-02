import React, { useContext } from "react";
import {
  AbsoluteFill,
  Audio,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { loadFont as loadDisplay } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import katex from "katex";
import "katex/dist/katex.min.css";

const { fontFamily: DISPLAY } = loadDisplay("normal", { weights: ["600", "700", "800"] });
const { fontFamily: MONOF } = loadMono("normal", { weights: ["400", "700"] });

/* ---------------- palette (sfondo bianco, testo blu) ---------------- */
const C = {
  ink: "#13245C", blue: "#1B50E0", blueSoft: "#9FB2D6", dim: "#647496",
  teal: "#0E9E8C", violet: "#7C4DEA", amber: "#E08A22", green: "#12A150", coral: "#E8583F",
  card: "#FFFFFF", line: "#E4EBF6", panel: "#F5F8FE", chipBg: "#E9F0FE",
};
const COL: Record<string, string> = { blue: C.blue, teal: C.teal, violet: C.violet, amber: C.amber, green: C.green, coral: C.coral };
const FONT = `${DISPLAY}, "Segoe UI", system-ui, sans-serif`;
const MONO = `${MONOF}, ui-monospace, Consolas, monospace`;
const SUB_H = 264; // altezza banda sottotitolo

type Step = any;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const envelope = (t: number, vs: number, ve: number, fade: number) => Math.min(clamp((t - vs) / fade), clamp((ve - t) / fade));

/* timeline.steps e visuals arrivano come PROPS (risolte da calculateMetadata in Root.tsx,
   che legge content/<id>.timeline.json + content/<id>.visuals.json lato Node prima del
   render) invece che da import statici: cosi' ogni render e' autosufficiente — nessun file
   condiviso da sovrascrivere, quindi nessuna corsa critica tra render/agenti in parallelo. */
export type LezioneProps = { id: string; timeline: { fps: number; total: number; steps: Step[] }; visuals: { visuals: any[] } };
const DataCtx = React.createContext<{ steps: Step[]; VISUALS: any[] }>({ steps: [], VISUALS: [] });

/* finestre temporali delle infografiche, calcolate dagli indici step */
const buildVisuals = (steps: Step[], visualsRaw: any[]) => visualsRaw.map((v) => {
  const a = steps[v.fromStep], b = steps[v.toStep] || steps[v.fromStep];
  return { ...v, start: a.start, end: b.start + b.dur };
});

/* ===================== SFONDO ===================== */
const BackgroundMotion: React.FC<{ t: number }> = ({ t }) => {
  const x = 50 + Math.sin(t * 0.26) * 13, y = 14 + Math.cos(t * 0.2) * 8;
  return <AbsoluteFill style={{ background: `radial-gradient(52% 40% at ${x}% ${y}%, rgba(27,80,224,0.06), transparent 70%)` }} />;
};

/* piccola molla d'ingresso per elementi in cascata */
const stag = (local: number, fps: number, i: number, d = 0.13) => {
  const s = spring({ frame: (local - i * d) * fps, fps, config: { damping: 18, mass: 0.6, stiffness: 150 } });
  return { opacity: clamp((local - i * d) / 0.18), ty: interpolate(s, [0, 1], [26, 0]) };
};

/* ===================== CARD WRAPPER ===================== */
const Card: React.FC<{ children: React.ReactNode; local: number; fps: number; badge?: string; title?: string; pad?: number }> = ({ children, local, fps, badge, title, pad = 48 }) => {
  const e = spring({ frame: local * fps, fps, config: { damping: 200 } });
  return (
    <div style={{ width: "min(1320px, 84%)", background: C.card, border: `1px solid ${C.line}`, borderRadius: 30, padding: `${pad}px ${pad + 6}px`, boxShadow: "0 34px 90px rgba(20,40,90,0.12)", transform: `translateY(${interpolate(e, [0, 1], [26, 0])}px) scale(${interpolate(e, [0, 1], [0.97, 1])})` }}>
      {badge ? <div style={{ fontFamily: MONO, fontSize: 21, letterSpacing: "0.16em", textTransform: "uppercase", color: C.blue, fontWeight: 700, marginBottom: 8, opacity: clamp(local / 0.25) }}>{badge}</div> : null}
      {title ? <div style={{ fontSize: 44, fontWeight: 800, color: C.ink, marginBottom: 26, letterSpacing: "-0.01em", opacity: clamp(local / 0.3) }}>{title}</div> : null}
      {children}
    </div>
  );
};

/* ===================== TEMPLATE ===================== */
const T_title: React.FC<any> = ({ v, local }) => (
  <div style={{ textAlign: "center", maxWidth: 1400, opacity: clamp(local / 0.4) }}>
    <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: "0.2em", textTransform: "uppercase", color: C.blue, marginBottom: 22, transform: `translateY(${interpolate(clamp(local / 0.5), [0, 1], [18, 0])}px)` }}>{v.eyebrow}</div>
    <div style={{ fontSize: 118, fontWeight: 800, color: C.ink, lineHeight: 1.04, letterSpacing: "-0.03em", transform: `translateY(${interpolate(clamp((local - 0.1) / 0.5), [0, 1], [26, 0])}px)` }}>{v.title}</div>
    {v.sub ? <div style={{ fontSize: 34, color: C.dim, marginTop: 26 }}>{v.sub}</div> : null}
  </div>
);

const T_define: React.FC<any> = ({ v, local, fps }) => (
  <Card local={local} fps={fps} badge={v.badge}>
    <div style={{ fontSize: 62, fontWeight: 800, color: C.blue, letterSpacing: "-0.01em", opacity: clamp((local - 0.15) / 0.3) }}>{v.term}</div>
    <div style={{ fontSize: 36, color: C.ink, lineHeight: 1.45, marginTop: 20, opacity: clamp((local - 0.3) / 0.35) }}>{v.def}</div>
  </Card>
);

const T_columns: React.FC<any> = ({ v, local, fps }) => (
  <Card local={local} fps={fps} badge={v.badge} title={v.title}>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
      {v.data.cols.map((c: [string, string], i: number) => {
        const a = stag(local, fps, i, 0.16);
        return (
          <div key={i} style={{ background: C.panel, border: `1px solid ${C.line}`, borderTop: `5px solid ${i === 0 ? C.blue : C.teal}`, borderRadius: 16, padding: "26px 26px", opacity: a.opacity, transform: `translateY(${a.ty}px)` }}>
            <div style={{ fontSize: 30, fontWeight: 800, color: i === 0 ? C.blue : C.teal, marginBottom: 12 }}>{c[0]}</div>
            <div style={{ fontSize: 27, color: C.dim, lineHeight: 1.4 }}>{c[1]}</div>
          </div>
        );
      })}
    </div>
    {v.data.note ? <div style={{ marginTop: 20, fontSize: 26, color: C.dim, textAlign: "center", opacity: clamp((local - 0.5) / 0.3) }}>{v.data.note}</div> : null}
  </Card>
);

const T_topics: React.FC<any> = ({ v, local, fps }) => (
  <Card local={local} fps={fps} badge={v.badge} title={v.title}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {v.data.items.map((tx: string, i: number) => {
        const a = stag(local, fps, i, 0.11);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: "16px 22px", opacity: a.opacity, transform: `translateY(${a.ty}px)` }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: C.chipBg, color: C.blue, display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 800, fontSize: 21, flex: "0 0 auto" }}>{i + 1}</div>
            <div style={{ fontSize: 30, fontWeight: 600, color: C.ink }}>{tx}</div>
          </div>
        );
      })}
    </div>
  </Card>
);

const T_trio: React.FC<any> = ({ v, local, fps }) => {
  const acc = [C.blue, C.teal, C.violet, C.amber];
  return (
    <Card local={local} fps={fps} badge={v.badge} title={v.title}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${v.data.cards.length},1fr)`, gap: 18 }}>
        {v.data.cards.map((c: [string, string], i: number) => {
          const a = stag(local, fps, i, 0.14);
          return (
            <div key={i} style={{ background: C.panel, border: `1px solid ${C.line}`, borderTop: `5px solid ${acc[i % 4]}`, borderRadius: 16, padding: "26px 20px", textAlign: "center", opacity: a.opacity, transform: `translateY(${a.ty}px)` }}>
              <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.06em", textTransform: "uppercase", color: acc[i % 4], fontWeight: 700, marginBottom: 12 }}>{c[0]}</div>
              <div style={{ fontSize: 26, color: C.dim, lineHeight: 1.4 }}>{c[1]}</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

const T_flow: React.FC<any> = ({ v, local, fps }) => (
  <Card local={local} fps={fps} badge={v.badge} title={v.title}>
    <div style={{ display: "flex", alignItems: "stretch", gap: 8, justifyContent: "center", flexWrap: "nowrap" }}>
      {v.data.steps.map((s: string, i: number) => {
        const a = stag(local, fps, i, 0.18);
        return (
          <React.Fragment key={i}>
            <div style={{ flex: "1 1 0", background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: "22px 16px", textAlign: "center", opacity: a.opacity, transform: `translateY(${a.ty}px)` }}>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.blue, color: "#fff", display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 800, fontSize: 20, margin: "0 auto 12px" }}>{i + 1}</div>
              <div style={{ fontSize: 24, color: C.ink, fontWeight: 600, lineHeight: 1.32 }}>{s}</div>
            </div>
            {i < v.data.steps.length - 1 ? <div style={{ alignSelf: "center", color: C.blueSoft, fontSize: 40, fontWeight: 800, opacity: a.opacity }}>→</div> : null}
          </React.Fragment>
        );
      })}
    </div>
  </Card>
);

const T_callout: React.FC<any> = ({ v, local }) => (
  <div style={{ width: "min(1240px, 82%)", textAlign: "center", opacity: clamp(local / 0.3) }}>
    <div style={{ fontSize: 130, lineHeight: 1, marginBottom: 18, transform: `scale(${interpolate(spring({ frame: local * 30, fps: 30, config: { damping: 12 } }), [0, 1], [0.5, 1])})` }}>{v.icon}</div>
    <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.16em", textTransform: "uppercase", color: C.blue, fontWeight: 700, marginBottom: 12 }}>{v.badge}</div>
    <div style={{ fontSize: 52, fontWeight: 800, color: C.ink, marginBottom: 18, letterSpacing: "-0.01em" }}>{v.title}</div>
    <div style={{ fontSize: 34, color: C.dim, lineHeight: 1.5, maxWidth: 1000, margin: "0 auto", opacity: clamp((local - 0.25) / 0.35) }}>{v.text}</div>
  </div>
);

const T_formula: React.FC<any> = ({ v, local, fps }) => (
  <Card local={local} fps={fps} badge={v.badge} title={v.title}>
    <div style={{ fontFamily: MONO, fontSize: 58, textAlign: "center", color: C.ink, fontWeight: 700, margin: "6px 0 30px", opacity: clamp((local - 0.15) / 0.3) }}>
      {v.data.tokens.map((tk: [string, string?], i: number) => <span key={i} style={{ color: tk[1] ? COL[tk[1]] : C.ink }}>{tk[0]}</span>)}
    </div>
    {v.data.legend ? (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 780, margin: "0 auto" }}>
        {v.data.legend.map((lg: [string, string], i: number) => {
          const a = stag(local, fps, i + 1, 0.14);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 27, color: C.dim, opacity: a.opacity, transform: `translateY(${a.ty}px)` }}>
              <i style={{ width: 18, height: 18, borderRadius: 5, background: COL[lg[0]] || C.blue, flex: "0 0 auto" }} />{lg[1]}
            </div>
          );
        })}
      </div>
    ) : null}
  </Card>
);

/* formula LaTeX vera (frazioni, integrali, sommatorie, pedici/apici) via KaTeX.
   v.data.tex = una riga, oppure v.data.lines = [riga1, riga2, ...] per una derivazione. */
const T_latex: React.FC<any> = ({ v, local, fps }) => {
  const lines: string[] = v.data.lines || (v.data.tex ? [v.data.tex] : []);
  return (
    <Card local={local} fps={fps} badge={v.badge} title={v.title}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26, alignItems: "center" }}>
        {lines.map((tex: string, i: number) => {
          const a = stag(local, fps, i, 0.16);
          const htmlStr = katex.renderToString(tex, { throwOnError: false, displayMode: true, output: "html" });
          return (
            <div
              key={i}
              style={{ color: C.ink, fontSize: 40, opacity: a.opacity, transform: `translateY(${a.ty}px)` }}
              dangerouslySetInnerHTML={{ __html: htmlStr }}
            />
          );
        })}
      </div>
      {v.data.note ? <div style={{ marginTop: 24, fontSize: 26, color: C.dim, textAlign: "center", opacity: clamp((local - 0.5) / 0.3) }}>{v.data.note}</div> : null}
    </Card>
  );
};

const T_payoff: React.FC<any> = ({ v, local, fps }) => {
  const W = 820, H = 440, x0 = 90, y0 = 360, xk = 380, yTop = 60, xEnd = 750, prem = y0 - 66;
  const draw = clamp((local - 0.25) / 0.9), axes = clamp(local / 0.3);
  return (
    <Card local={local} fps={fps} badge={v.badge} title={v.title}>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
        <line x1={x0} y1={prem} x2={W - 30} y2={prem} stroke={C.line} strokeDasharray="6 6" opacity={axes} />
        <line x1={x0} y1={40} x2={x0} y2={y0} stroke="#C9D5EA" strokeWidth={2} opacity={axes} />
        <line x1={x0} y1={y0} x2={W - 30} y2={y0} stroke="#C9D5EA" strokeWidth={2} opacity={axes} />
        <line x1={xk} y1={50} x2={xk} y2={y0} stroke={C.line} strokeDasharray="7 7" opacity={axes} />
        <polyline points={`${x0},${prem} ${xk},${prem} ${xEnd},${yTop}`} fill="none" stroke={C.green} strokeWidth={5} strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        <circle cx={xk} cy={prem} r={7} fill={C.blue} opacity={clamp((local - 0.9) / 0.3)} />
        <text x={xk} y={y0 + 32} textAnchor="middle" fill={C.blue} fontSize={24} fontFamily={FONT} fontWeight={600} opacity={axes}>Strike 100</text>
        <text x={x0 - 12} y={prem + 6} textAnchor="end" fill={C.dim} fontSize={22} fontFamily={FONT} opacity={axes}>−premio</text>
        <text x={W - 30} y={yTop + 2} textAnchor="end" fill={C.green} fontSize={24} fontFamily={FONT} fontWeight={600} opacity={clamp((local - 0.9) / 0.3)}>profitto ▲</text>
        <text x={W - 30} y={y0 + 32} textAnchor="end" fill={C.dim} fontSize={22} fontFamily={FONT} opacity={axes}>prezzo →</text>
      </svg>
    </Card>
  );
};

const T_curve: React.FC<any> = ({ v, local, fps }) => {
  const W = 820, H = 440, x0 = 100, y0 = 360, xE = 760, yT = 70;
  const d = v.data || {};
  const draw = clamp((local - 0.25) / 0.9), axes = clamp(local / 0.3);
  // convesso decrescente (prezzo bond vs tasso): parte alto a sx, scende e si appiattisce
  const path = d.shape === "up"
    ? `M ${x0},${y0} Q ${(x0 + xE) / 2},${y0} ${xE},${yT}`
    : d.shape === "inverted"
      ? `M ${x0},${y0 - 40} Q ${(x0 + xE) / 2},${yT} ${xE},${y0 - 20}`
      : `M ${x0},${yT} Q ${x0 + 150},${y0} ${xE},${y0 - 24}`; // convex
  return (
    <Card local={local} fps={fps} badge={v.badge} title={v.title}>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
        <line x1={x0} y1={40} x2={x0} y2={y0} stroke="#C9D5EA" strokeWidth={2} opacity={axes} />
        <line x1={x0} y1={y0} x2={W - 30} y2={y0} stroke="#C9D5EA" strokeWidth={2} opacity={axes} />
        <path d={path} fill="none" stroke={C.blue} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        {d.ylabel ? <text x={x0 - 14} y={yT + 20} textAnchor="end" fill={C.dim} fontSize={22} fontFamily={FONT}>{d.ylabel}</text> : null}
        {d.xlabel ? <text x={W - 30} y={y0 + 32} textAnchor="end" fill={C.dim} fontSize={22} fontFamily={FONT}>{d.xlabel} →</text> : null}
      </svg>
      {d.note ? <div style={{ textAlign: "center", fontSize: 26, color: C.dim, marginTop: 4, opacity: clamp((local - 0.6) / 0.3) }}>{d.note}</div> : null}
    </Card>
  );
};

const TEMPLATES: Record<string, React.FC<any>> = {
  title: T_title, define: T_define, columns: T_columns, topics: T_topics,
  trio: T_trio, flow: T_flow, callout: T_callout, formula: T_formula, payoff: T_payoff, curve: T_curve,
  latex: T_latex,
};

/* ===================== VISUAL STAGE (alto) ===================== */
const VisualStage: React.FC<{ t: number; fps: number }> = ({ t, fps }) => {
  const { VISUALS } = useContext(DataCtx);
  return (
  <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: SUB_H, display: "grid", placeItems: "center", padding: "40px 4%" }}>
    {VISUALS.map((v, i) => {
      if (t < v.start - 0.3 || t > v.end + 0.3) return null;
      const op = envelope(t, v.start - 0.3, v.end + 0.3, 0.34);
      const Tpl = TEMPLATES[v.template] || T_define;
      return (
        <div key={i} style={{ position: "absolute", opacity: op, width: "100%", display: "grid", placeItems: "center", padding: "0 4%" }}>
          <Tpl v={v} local={t - v.start} fps={fps} />
        </div>
      );
    })}
  </div>
  );
};

/* ===================== SOTTOTITOLO (basso, o centrato se non c'è infografica) ===================== */
/* quando nessuna infografica e' attiva, la caption occupa tutto lo schermo (centrata) invece
   di restare schiacciata nella banda bassa con la zona alta vuota */
const isVisualActive = (VISUALS: any[], t: number) => VISUALS.some((v) => t >= v.start - 0.3 && t <= v.end + 0.3);

const Subtitle: React.FC<{ t: number; fps: number }> = ({ t, fps }) => {
  const { steps, VISUALS } = useContext(DataCtx);
  const step = steps.find((s) => t >= s.start && t < s.start + s.dur) || null;
  const visualOn = isVisualActive(VISUALS, t);
  const content = step && step.kind === "speech" ? <SubWords step={step} t={t} big={!visualOn} /> : step ? <div style={{ fontSize: visualOn ? 42 : 66, fontWeight: 700, color: C.blue, textAlign: "center", maxWidth: 1400, opacity: clamp((t - step.start) / 0.3) }}>{step.say}</div> : null;

  if (visualOn) {
    return (
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: SUB_H, display: "grid", placeItems: "center", padding: "0 9%", borderTop: `1px solid ${C.line}`, background: "linear-gradient(180deg, rgba(233,241,252,0) 0%, rgba(245,248,254,0.6) 100%)" }}>
        {content}
      </div>
    );
  }
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: "0 9%" }}>
      {content}
    </div>
  );
};

const SubWords: React.FC<{ step: Step; t: number; big?: boolean }> = ({ step, t, big }) => {
  const words = step.words || [];
  const n = words.reduce((a: number, w: any) => a + w.w.length + 1, 0);
  const fs = big ? (n < 46 ? 78 : n < 80 ? 66 : 54) : (n < 46 ? 50 : n < 80 ? 44 : 38);
  return (
    <div style={{ maxWidth: big ? 1700 : 1500, textAlign: "center", fontWeight: 800, fontSize: fs, lineHeight: 1.28, letterSpacing: "-0.01em" }}>
      {words.map((w: any, i: number) => {
        if (t < w.start) return null;
        const past = t >= w.start + w.dur;
        const ap = clamp((t - w.start) / 0.1);
        const base: React.CSSProperties = { display: "inline-block", margin: "0.05em 0.13em", opacity: ap };
        if (w.key) return <span key={i} style={{ ...base, background: C.blue, color: "#fff", borderRadius: 12, padding: "1px 14px" }}>{w.w}</span>;
        return <span key={i} style={{ ...base, color: past ? C.blueSoft : C.blue }}>{w.w}</span>;
      })}
    </div>
  );
};

/* ===================== ROOT ===================== */
export const Lezione: React.FC<LezioneProps> = ({ id, timeline, visuals }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const steps: Step[] = timeline.steps as Step[];
  const VISUALS = buildVisuals(steps, visuals.visuals as any[]);
  return (
    <DataCtx.Provider value={{ steps, VISUALS }}>
    <AbsoluteFill style={{ background: "radial-gradient(135% 105% at 50% 0%, #FFFFFF, #E9F1FC 80%)", fontFamily: FONT }}>
      <Audio src={staticFile(`${id}.wav`)} />
      <BackgroundMotion t={t} />
      <VisualStage t={t} fps={fps} />
      <Subtitle t={t} fps={fps} />
    </AbsoluteFill>
    </DataCtx.Provider>
  );
};
