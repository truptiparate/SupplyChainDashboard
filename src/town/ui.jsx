import { useState } from "react";
import Icon from "../components/Icon.jsx";
import Art from "./art.jsx";
import { soundOn, setSoundOn } from "./progress.js";
import { play } from "./sound.js";

/* Small pieces every Chain Town page uses. */
export function Next({ onClick, ready = true, children = "Next" }) {
  return (
    <button type="button" className="tn-btn" onClick={onClick} disabled={!ready}>
      {ready ? <>{children} <Icon name="arrowRight" size={16} strokeWidth={2.6} /></> : <span className="tn-dots" aria-label="Wait a moment"><i /><i /><i /></span>}
    </button>
  );
}

/* The bar at the top: a way back on the left, `children` in the middle, switches on the right. */
export function Bar({ back, backText, digital, onDigital, sound = true, right, children }) {
  const [on, setOn] = useState(soundOn);
  return (
    <header className="tn-top">
      <button type="button" className="tn-pill" onClick={back}><Icon name="arrowLeft" size={15} /> <span>{backText}</span></button>
      {children}
      <div className="tn-right">
        {right}
        {onDigital && (
          <button type="button" className={`tn-pill${digital ? " lit" : ""}`} aria-pressed={digital} onClick={onDigital}><Icon name="screen" size={16} /> <span>Live view</span></button>
        )}
        {sound && (
          <button type="button" className="tn-pill round" aria-pressed={on} aria-label="Sound" title={on ? "Sound is on" : "Sound is off"} onClick={() => { setSoundOn(!on); setOn(!on); play("tap"); }}><Icon name={on ? "sound" : "mute"} size={17} /></button>
        )}
      </div>
    </header>
  );
}

/* A picture of the town for each level; the drawn answer picture stands in while there is none. */
const PICS = import.meta.glob("./pics/*.webp", { eager: true, query: "?url", import: "default" });
export function Pic({ lesson }) {
  const src = PICS[`./pics/${lesson.id}.webp`];
  return src ? <img src={src} alt="" loading="lazy" /> : <Art name={lesson.ask.options.find((o) => o.id === lesson.ask.answer).art} />;
}
