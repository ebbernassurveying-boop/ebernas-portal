import LOGO from "../../assets/logo-full.webp";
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
            <circle cx="112" cy="142" r="5" fill="#122335" stroke="#6ee7b7" strokeWidth="2" />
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
            <circle cx="200" cy="187" r="4" fill="#122335" stroke="#6ee7b7" strokeWidth="2" />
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
          <p className="bx-tt">Portal</p>
        </div>
      </div>

      <button style={S.skip} onClick={skip}>Skip →</button>
    </div>
  );
}

const S = {
  stage: {
    position: "fixed", inset: 0, zIndex: 9999, overflow: "hidden",
    background: "linear-gradient(180deg, #0a1f16 0%, #0c2419 50%, #122335 100%)",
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
    color: rgba(222,234,246,0.55); font-size: 13px; letter-spacing: 0.12em;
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
  .bx-logo { width:min(520px,86vw); height:auto; }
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
