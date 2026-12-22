"use client";
import { useRef, useState, useEffect } from "react";
type Rec = {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult(e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }): void;
  onerror(): void;
  onend(): void;
};
type Ctor = new () => Rec;
export function say(text: string, hi: boolean) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const msg = new SpeechSynthesisUtterance(text);
  msg.lang = hi ? "hi-IN" : "en-IN";
  window.speechSynthesis.speak(msg);
}
export function Mic({
  hi,
  onText,
  label = "Speak",
}: {
  hi: boolean;
  onText: (s: string) => void;
  label?: string;
}) {
  const ref = useRef<Rec | null>(null);
  const [live, setLive] = useState(false),
    [error, setError] = useState("");
  useEffect(
    () => () => {
      const r = ref.current;
      ref.current = null;
      r?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );
  function start() {
    if (ref.current) {
      ref.current.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    setError("");
    const w = window as Window & {
      SpeechRecognition?: Ctor;
      webkitSpeechRecognition?: Ctor;
    };
    const API = w.SpeechRecognition || w.webkitSpeechRecognition;
    const fallback = hi
      ? "Mic na chale toh keyboard ka mic ya typing istemaal karein."
      : "Check mic permission or use your phone keyboard’s microphone or typing.";
    if (!API) return setError(fallback);
    try {
      const rec = new API();
      ref.current = rec;
      rec.lang = hi ? "hi-IN" : "en-IN";
      rec.onresult = (e) => {
        if (ref.current !== rec) return;
        const text = Array.from(e.results, (r) => r[0]?.transcript)
          .join(" ")
          .trim();
        ref.current = null;
        setLive(false);
        if (text) onText(text);
        else setError(fallback);
      };
      rec.onerror = rec.onend = () => {
        if (ref.current === rec) {
          ref.current = null;
          setLive(false);
          setError(fallback);
        }
      };
      setLive(true);
      rec.start();
    } catch {
      ref.current = null;
      setLive(false);
      setError(fallback);
    }
  }
  return (
    <>
      <button
        type="button"
        className={live ? "record" : "mic"}
        aria-pressed={live}
        onClick={start}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 10a7 7 0 0014 0M12 17v5M8 22h8" />
        </svg>
        {live ? "Listening · Stop" : label}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
