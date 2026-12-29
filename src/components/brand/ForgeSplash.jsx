import React, { useEffect, useRef, useState } from "react";
import MARK from "../../assets/forge-mark.webp";
import PRO from "../../assets/forge-pro.webp";

/* Reygun Forge splash pagbukas ng app: marka na may kidlat (2s), tapos Reygun Forge Pro (1.3s).
   Pindutin para lampasan. Ang logo ay galing sa opisyal na artwork; huwag iguhit ulit o baguhin ang kulay. */
const MARK_MS = 2000, PRO_MS = 1300;

export default function ForgeSplash({ onDone }) {
  const still = useRef(!!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches).current;
  const [step, setStep] = useState(0);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    const a = setTimeout(() => setStep(1), MARK_MS), b = setTimeout(() => done.current(), MARK_MS + PRO_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <button type="button" className="fg" onClick={() => done.current()} aria-label="Reygun Forge. Pindutin para magpatuloy">
      <style>{`
        .fg { position:fixed; inset:0; z-index:900; width:100%; border:0; padding:24px; background:#fff; display:grid; place-items:center; cursor:pointer; }
        .fg-in { display:block; position:relative; width:min(68vw,340px); }
        .fg img { display:block; width:100%; height:auto; }
        .fg svg { position:absolute; left:-16%; top:-22%; width:132%; height:144%; overflow:visible; pointer-events:none; }
        .fg path { fill:none; stroke:#ffb400; stroke-width:5; stroke-linejoin:miter; stroke-dasharray:1; stroke-dashoffset:1; }
        .fg.go .fg-in { animation:fgin .35s ease-out both; }
        .fg.go path { animation:fgbolt .8s ease-out .45s both; } .fg.go path + path { animation-delay:.65s; stroke:#4b0096; }
        @keyframes fgin { from { opacity:0; transform:scale(.94); } to { opacity:1; transform:none; } }
        @keyframes fgbolt { 0% { stroke-dashoffset:1; opacity:1; } 45% { stroke-dashoffset:0; opacity:1; } 100% { stroke-dashoffset:0; opacity:0; } }
        .fg:focus-visible { outline:3px solid #4b0096; outline-offset:-6px; }
      `}</style>
      <span key={step} className="fg-in" ref={(n) => { if (n && !still) n.parentNode.classList.add("go"); }}>
        <img src={step ? PRO : MARK} alt={step ? "Reygun Forge Pro, Engineering Software" : "Reygun Forge"} />
        {!step && !still && <svg viewBox="0 0 200 150" aria-hidden="true"><path pathLength="1" d="M22 4L40 26L28 30L48 52" /><path pathLength="1" d="M182 146L166 126L177 122L158 102" /></svg>}
      </span>
      <img src={PRO} alt="" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
    </button>
  );
}
