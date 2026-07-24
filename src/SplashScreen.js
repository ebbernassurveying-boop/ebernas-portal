import React, { useEffect, useState } from "react";

/* ──────────────────────────────────────────────────────────────────────────
   SplashScreen — surveyor journey intro bago ang login.

   Apat na eksena, may tao sa bawat isa, tapos ang EBC logo:
     1. Field survey (total station + measuring beam)
     2. GPS (satellite positioning)
     3. Blueprint (lot plan na dinodrowing)
     4. 360° scan (radar sweep)
     5. Office (laptop — compute & encode)
     → Logo + "Bernas Portal"

   Ang logo ay naka-embed bilang base64 (~9KB) — walang hiwalay na file,
   gumagana offline. May "Skip" button para sa mga nagmamadali.
   Reduced-motion: dumideretso agad sa login.
   ────────────────────────────────────────────────────────────────────────── */

const LOGO = "data:image/png;base64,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";
const TOTAL_MS = 13400;   // 5 scene + logo hold

export default function SplashScreen({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) { onDone?.(); return; }
    const fadeAt = setTimeout(() => setLeaving(true), TOTAL_MS - 500);
    const doneAt = setTimeout(() => onDone?.(), TOTAL_MS);
    return () => { clearTimeout(fadeAt); clearTimeout(doneAt); };
  }, [onDone]);

  const skip = () => { setLeaving(true); setTimeout(() => onDone?.(), 350); };

  return (
    <div style={{ ...S.stage, opacity: leaving ? 0 : 1 }}>
      <style>{CSS}</style>

      {/* SCENE 1 — FIELD */}
      <div className="bx-scene bx-s1" aria-hidden="true">
        <svg viewBox="0 0 400 300" width="440" height="330">
          <line stroke="#34d399" strokeWidth="2.5" x1="20" y1="230" x2="380" y2="230" opacity="0.4" />
          <g className="bx-person">
            <circle className="bx-f" cx="150" cy="120" r="14" />
            <path className="bx-f" d="M143 134 Q137 165 141 195 L159 195 Q163 165 157 134 Z" />
            <path className="bx-i" d="M145 148 Q125 152 112 145" strokeWidth="6" strokeLinecap="round" />
            <line className="bx-i" x1="147" y1="195" x2="143" y2="230" strokeWidth="6" strokeLinecap="round" />
            <line className="bx-i" x1="155" y1="195" x2="160" y2="230" strokeWidth="6" strokeLinecap="round" />
            <line className="bx-i" x1="112" y1="150" x2="90" y2="230" strokeWidth="3" />
            <line className="bx-i" x1="112" y1="150" x2="120" y2="230" strokeWidth="3" />
            <rect className="bx-f" x="98" y="132" width="28" height="20" rx="3" />
            <circle cx="112" cy="142" r="5" fill="#0a1a13" stroke="#6ee7b7" strokeWidth="2" />
          </g>
          <line className="bx-beam" x1="126" y1="142" x2="360" y2="90" />
          <circle className="bx-target" cx="360" cy="90" r="6" />
        </svg>
        <div className="bx-cap">Field survey — total station</div>
      </div>

      {/* SCENE 2 — GPS */}
      <div className="bx-scene bx-s2" aria-hidden="true">
        <svg viewBox="0 0 400 300" width="440" height="330">
          <g className="bx-sat">
            <rect className="bx-f" x="180" y="40" width="40" height="20" rx="3" />
            <rect className="bx-f" x="150" y="44" width="24" height="12" />
            <rect className="bx-f" x="226" y="44" width="24" height="12" />
          </g>
          <circle className="bx-sig bx-sig1" cx="200" cy="70" r="20" />
          <circle className="bx-sig bx-sig2" cx="200" cy="70" r="20" />
          <circle className="bx-sig bx-sig3" cx="200" cy="70" r="20" />
          <line className="bx-i" stroke="#6ee7b7" x1="200" y1="66" x2="200" y2="150" strokeDasharray="4 5" opacity="0.6" />
          <g className="bx-person">
            <circle className="bx-f" cx="200" cy="170" r="14" />
            <path className="bx-f" d="M193 184 Q187 210 191 235 L209 235 Q213 210 207 184 Z" />
            <line className="bx-i" x1="197" y1="235" x2="193" y2="270" strokeWidth="6" strokeLinecap="round" />
            <line className="bx-i" x1="205" y1="235" x2="209" y2="270" strokeWidth="6" strokeLinecap="round" />
            <line className="bx-i" stroke="#6ee7b7" x1="215" y1="200" x2="215" y2="150" strokeWidth="3" />
          </g>
          <line stroke="#34d399" strokeWidth="2.5" x1="40" y1="270" x2="360" y2="270" opacity="0.4" />
        </svg>
        <div className="bx-cap">GPS — satellite positioning</div>
      </div>

      {/* SCENE 3 — BLUEPRINT */}
      <div className="bx-scene bx-s3" aria-hidden="true">
        <svg viewBox="0 0 400 300" width="440" height="330">
          <polygon className="bx-plan" points="120,80 300,100 320,220 180,250 90,180" />
          <circle className="bx-pd bx-pd1" cx="120" cy="80" r="5" />
          <circle className="bx-pd bx-pd2" cx="300" cy="100" r="5" />
          <circle className="bx-pd bx-pd3" cx="320" cy="220" r="5" />
          <circle className="bx-pd bx-pd4" cx="180" cy="250" r="5" />
          <g className="bx-person">
            <circle className="bx-f" cx="60" cy="150" r="12" />
            <path className="bx-f" d="M54 162 Q50 185 54 205 L68 205 Q72 185 66 162 Z" />
            <path className="bx-i" d="M64 172 Q90 178 110 175" strokeWidth="5" strokeLinecap="round" />
          </g>
          <text x="205" y="70" fill="rgba(110,231,183,0.6)" fontSize="11" fontFamily="monospace" textAnchor="middle">N 78°E · 42.10m</text>
        </svg>
        <div className="bx-cap">Blueprint — lot plan</div>
      </div>

      {/* SCENE 4 — 360 SCAN */}
      <div className="bx-scene bx-s4" aria-hidden="true">
        <svg viewBox="0 0 400 300" width="440" height="330">
          <circle className="bx-ring" cx="200" cy="150" r="60" />
          <circle className="bx-ring" cx="200" cy="150" r="100" />
          <circle className="bx-ring" cx="200" cy="150" r="140" />
          <g transform="translate(200,150)">
            <g className="bx-sweep">
              <path d="M0 0 L140 0 A140 140 0 0 1 100 100 Z" fill="rgba(110,231,183,0.15)" />
              <line x1="0" y1="0" x2="140" y2="0" stroke="#6ee7b7" strokeWidth="2" />
            </g>
          </g>
          <g className="bx-person">
            <circle className="bx-f" cx="200" cy="130" r="12" />
            <path className="bx-f" d="M194 142 Q190 162 194 180 L206 180 Q210 162 206 142 Z" />
            <rect className="bx-f" x="188" y="180" width="24" height="14" rx="2" />
            <circle cx="200" cy="187" r="4" fill="#0a1a13" stroke="#6ee7b7" strokeWidth="2" />
          </g>
        </svg>
        <div className="bx-cap">360° scan — full field</div>
      </div>

      {/* SCENE 5 — OFFICE / LAPTOP */}
      <div className="bx-scene bx-s5" aria-hidden="true">
        <svg viewBox="0 0 400 300" width="440" height="330">
          <g className="bx-laptop">
            <rect className="bx-f" x="140" y="90" width="120" height="80" rx="4" />
            <line className="bx-code bx-c1" x1="152" y1="106" x2="200" y2="106" />
            <line className="bx-code bx-c2" x1="152" y1="118" x2="230" y2="118" />
            <line className="bx-code bx-c3" x1="152" y1="130" x2="185" y2="130" />
            <line className="bx-code bx-c4" x1="152" y1="142" x2="220" y2="142" />
            <text className="bx-result" x="200" y="160" textAnchor="middle">AREA = 1,250 m²</text>
            <path className="bx-f" d="M128 170 L272 170 L285 195 L115 195 Z" />
          </g>
          <g className="bx-person">
            <circle className="bx-f" cx="320" cy="120" r="14" />
            <path className="bx-f" d="M313 134 Q305 160 310 185 L332 185 Q338 160 330 134 Z" />
            <path className="bx-i" d="M314 150 Q295 165 275 178" strokeWidth="6" strokeLinecap="round" />
            <path className="bx-i" d="M312 185 L308 210 L285 210" strokeWidth="7" strokeLinecap="round" />
          </g>
          <line className="bx-i" x1="60" y1="210" x2="360" y2="210" opacity="0.4" />
        </svg>
        <div className="bx-cap">Office — compute &amp; encode</div>
      </div>

      {/* LOGO */}
      <div className="bx-logo-scene" aria-hidden="true">
        <img className="bx-logo" src={LOGO} alt="E.B. Bernas Land Consultancy" />
        <div className="bx-wm">
          <p className="bx-eb">E.B. Bernas Land Consultancy</p>
          <p className="bx-tt">Bernas Portal</p>
        </div>
      </div>

      <button style={S.skip} onClick={skip}>Skip →</button>
    </div>
  );
}

const S = {
  stage: {
    position: "fixed", inset: 0, zIndex: 9999, overflow: "hidden",
    background: "linear-gradient(180deg, #0a1f16 0%, #0c2419 50%, #0a1a13 100%)",
    transition: "opacity 0.5s ease",
  },
  skip: {
    position: "absolute", bottom: 24, right: 24, zIndex: 10,
    background: "rgba(52,211,153,0.12)", color: "#34d399",
    border: "1px solid rgba(52,211,153,0.3)", padding: "8px 18px",
    borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
  },
};

const CSS = `
  .bx-scene { position: absolute; inset: 0; opacity: 0; display: flex; align-items: center; justify-content: center; }
  .bx-scene svg { overflow: visible; }
  .bx-i { stroke: #34d399; stroke-width: 2.5; fill: none; }
  .bx-f { fill: #0e3524; stroke: #34d399; stroke-width: 2; }
  .bx-cap {
    position: absolute; bottom: 16%; left: 50%; transform: translateX(-50%);
    color: rgba(220,245,230,0.55); font-size: 13px; letter-spacing: 0.12em;
    text-transform: uppercase; font-weight: 600; text-align: center; white-space: nowrap;
  }
  .bx-s1 { animation: bxShow 2.6s ease 0.0s forwards; }
  .bx-s2 { animation: bxShow 2.6s ease 2.4s forwards; }
  .bx-s3 { animation: bxShow 2.6s ease 4.8s forwards; }
  .bx-s4 { animation: bxShow 2.6s ease 7.2s forwards; }
  .bx-s5 { animation: bxShow 2.6s ease 9.6s forwards; }

  .bx-laptop { opacity:0; animation: bxRise 0.7s cubic-bezier(0.34,1.3,0.64,1) 0.2s forwards; }
  .bx-code { stroke:#6ee7b7; stroke-width:2.5; stroke-linecap:round; opacity:0; }
  .bx-c1 { animation: bxType 0.3s ease 0.6s forwards; }
  .bx-c2 { animation: bxType 0.3s ease 0.9s forwards; }
  .bx-c3 { animation: bxType 0.3s ease 1.2s forwards; }
  .bx-c4 { animation: bxType 0.3s ease 1.5s forwards; }
  @keyframes bxType { from{opacity:0} to{opacity:0.85} }
  .bx-result { fill:#6ee7b7; font-size:12px; font-weight:700; font-family:monospace; opacity:0;
    animation: bxPing 0.5s ease 1.9s forwards; }
  @keyframes bxShow { 0%{opacity:0;transform:scale(1.04)} 12%{opacity:1;transform:scale(1)} 82%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(0.98)} }

  .bx-person { animation: bxRise 0.7s cubic-bezier(0.34,1.3,0.64,1) forwards; }
  @keyframes bxRise { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }

  .bx-beam { stroke:#6ee7b7; stroke-width:2.5; stroke-linecap:round; filter:drop-shadow(0 0 5px rgba(110,231,183,0.6));
    stroke-dasharray:260; stroke-dashoffset:260; animation:bxDraw 1s ease 0.7s forwards; }
  .bx-target { fill:#6ee7b7; opacity:0; animation:bxPing 0.5s ease 1.5s forwards; }
  @keyframes bxDraw { to { stroke-dashoffset:0; } }
  @keyframes bxPing { 0%{opacity:0;transform:scale(0);transform-box:fill-box;transform-origin:center} 60%{opacity:1;transform:scale(1.6)} 100%{opacity:1;transform:scale(1)} }

  .bx-sat { opacity:0; animation:bxSatIn 0.8s ease 0.3s forwards; }
  @keyframes bxSatIn { from{opacity:0;transform:translate(-40px,-20px)} to{opacity:1;transform:none} }
  .bx-sig { stroke:#6ee7b7; stroke-width:2; fill:none; opacity:0; }
  .bx-sig1 { animation:bxSig 1.4s ease 0.9s infinite; }
  .bx-sig2 { animation:bxSig 1.4s ease 1.2s infinite; }
  .bx-sig3 { animation:bxSig 1.4s ease 1.5s infinite; }
  @keyframes bxSig { 0%{opacity:0.8;transform:scale(0.3);transform-origin:center} 100%{opacity:0;transform:scale(1);transform-origin:center} }

  .bx-plan { stroke:#34d399; stroke-width:2.5; fill:rgba(52,211,153,0.05);
    stroke-dasharray:700; stroke-dashoffset:700; animation:bxDraw 1.6s ease 0.4s forwards; }
  .bx-pd { fill:#6ee7b7; opacity:0; }
  .bx-pd1 { animation:bxPing 0.4s ease 0.6s forwards; }
  .bx-pd2 { animation:bxPing 0.4s ease 1.0s forwards; }
  .bx-pd3 { animation:bxPing 0.4s ease 1.4s forwards; }
  .bx-pd4 { animation:bxPing 0.4s ease 1.8s forwards; }

  .bx-ring { stroke:rgba(52,211,153,0.3); stroke-width:1.5; fill:none; opacity:0; animation:bxFade 0.6s ease 0.3s forwards; }
  .bx-sweep { animation:bxSpin 1.6s linear 0.4s infinite; transform-origin:0 0; }
  @keyframes bxSpin { to { transform:rotate(360deg); } }

  .bx-logo-scene { position:absolute; inset:0; display:flex; flex-direction:column;
    align-items:center; justify-content:center; opacity:0; animation:bxLogoIn 1s ease 12.0s forwards; }
  @keyframes bxLogoIn { from{opacity:0;transform:scale(0.9)} to{opacity:1;transform:scale(1)} }
  .bx-logo { width:176px; height:176px; object-fit:contain;
    filter:drop-shadow(0 0 20px rgba(127,176,105,0.4)) drop-shadow(0 6px 24px rgba(52,211,153,0.35)); }
  .bx-wm { text-align:center; margin-top:18px; opacity:0; animation:bxFade 0.7s ease 12.5s forwards; }
  .bx-eb { font-size:11px; letter-spacing:0.28em; text-transform:uppercase; color:#34d399; font-weight:700; }
  .bx-tt { font-size:24px; font-weight:800; color:#eafff5; margin-top:8px; }
  @keyframes bxFade { to { opacity:1; } }

  @media (prefers-reduced-motion: reduce) {
    .bx-scene, .bx-person, .bx-beam, .bx-target, .bx-sat, .bx-sig, .bx-plan, .bx-pd,
    .bx-ring, .bx-sweep, .bx-laptop, .bx-code, .bx-result, .bx-logo-scene, .bx-wm {
      animation: none !important;
    }
  }
`;
