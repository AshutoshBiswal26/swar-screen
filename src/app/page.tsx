"use client";

import React, { useRef, useState } from "react";

interface Scorecard {
  score: number;
  recommendation: "FAST-TRACK" | "HOLD";
  summary: string;
  checks: {
    experience: boolean;
    readinessOrAsset: boolean;
    availability: boolean;
  };
}

interface Message {
  speaker: "AI" | "Candidate";
  text: string;
}

export default function Home() {
  const [role, setRole] = useState("Delivery Executive");
  const [location, setLocation] = useState("Hyderabad");
  const [language, setLanguage] = useState("Hindi / Hinglish");
  const [step, setStep] = useState(1);
  const [inputText, setInputText] = useState("");
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      speaker: "AI",
      text: "Namaste! Welcome to SwarScreen. Tell me briefly about your work experience for this role.",
    },
  ]);
  const [scorecard, setScorecard] = useState<Scorecard | null>(null);
  const [loading, setLoading] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const speak = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language.includes("Hindi") ? "hi-IN" : "en-IN";
      window.speechSynthesis.speak(utter);
    }
  };

  const sendTurn = async (spokenText: string, noisy = false) => {
    if (!noisy && !spokenText.trim()) return;

    setLoading(true);
    if (!noisy) {
      setMessages((prev) => [...prev, { speaker: "Candidate", text: spokenText }]);
    }

    try {
      const res = await fetch("/api/screen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          location,
          language,
          step,
          transcript: spokenText,
          noisy,
        }),
      });

      const data = await res.json();
      setMessages((prev) => [...prev, { speaker: "AI", text: data.reply }]);
      speak(data.reply);

      if (data.status === "next") {
        setStep((s) => s + 1);
      } else if (data.status === "completed" && data.scorecard) {
        setScorecard(data.scorecard);
      }

      setInputText("");
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      alert(
        "Browser SpeechRecognition is unavailable here. Type or paste spoken text in the box and click Send."
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language.includes("Hindi") ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setInputText(transcript);
      sendTurn(transcript, false);
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const resetCall = () => {
    setStep(1);
    setScorecard(null);
    setInputText("");
    setMessages([
      {
        speaker: "AI",
        text: `Namaste! Welcome to SwarScreen for ${role} in ${location}. Tell me briefly about your experience.`,
      },
    ]);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">SwarScreen</h1>
            <p className="text-sm text-slate-400">
              Instant Multilingual AI Voice Screening for Bharat SMB &amp;
              Frontline Hiring
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role"
            />
            <input
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City"
            />
            <select
              className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option>Hindi / Hinglish</option>
              <option>Indian English</option>
            </select>
            <button
              onClick={resetCall}
              className="bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded text-sm"
            >
              Reset
            </button>
          </div>
        </header>

        <div className="grid md:grid-cols-2 gap-6">
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              <div className="text-xs uppercase tracking-wider text-emerald-400">
                Candidate Voice Screen · Step {Math.min(step, 3)} of 3
              </div>
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-sm ${
                    m.speaker === "AI"
                      ? "bg-slate-800 text-slate-100"
                      : "bg-indigo-950/70 border border-indigo-800/60 text-indigo-100 ml-6"
                  }`}
                >
                  <span className="font-semibold mr-2">{m.speaker}:</span>
                  {m.text}
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex gap-2">
                <input
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Speak with mic or type candidate reply..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendTurn(inputText, false);
                  }}
                />
                <button
                  onClick={() => sendTurn(inputText, false)}
                  disabled={loading}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium"
                >
                  Send
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={toggleMic}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    listening
                      ? "bg-rose-600 text-white"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white"
                  }`}
                >
                  {listening ? "Stop Mic..." : "Speak (Mic)"}
                </button>
                <button
                  onClick={() => sendTurn("", true)}
                  disabled={loading}
                  className="bg-amber-900/60 hover:bg-amber-800/60 border border-amber-700/60 text-amber-200 px-3 py-2 rounded-lg text-xs"
                >
                  Simulate Noisy Line
                </button>
              </div>
            </div>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Live Recruiter Scorecard</h2>
              {scorecard && (
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded ${
                    scorecard.recommendation === "FAST-TRACK"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  {scorecard.recommendation} · {scorecard.score}/10
                </span>
              )}
            </div>

            {!scorecard ? (
              <p className="text-sm text-slate-400">
                Complete the 3-step voice screen on the left to generate the
                structured candidate summary and eligibility checklist.
              </p>
            ) : (
              <div className="space-y-4 text-sm">
                <p className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-200">
                  {scorecard.summary}
                </p>

                <div className="space-y-2">
                  <div className="font-medium text-slate-300">
                    Screening Signals
                  </div>
                  <div className="flex justify-between bg-slate-950 px-3 py-2 rounded border border-slate-800">
                    <span>Relevant Work Experience</span>
                    <span>
                      {scorecard.checks.experience ? "Verified" : "Needs Check"}
                    </span>
                  </div>
                  <div className="flex justify-between bg-slate-950 px-3 py-2 rounded border border-slate-800">
                    <span>Vehicle / License / Role Fit</span>
                    <span>
                      {scorecard.checks.readinessOrAsset
                        ? "Verified"
                        : "Needs Check"}
                    </span>
                  </div>
                  <div className="flex justify-between bg-slate-950 px-3 py-2 rounded border border-slate-800">
                    <span>Joining Availability</span>
                    <span>
                      {scorecard.checks.availability
                        ? "Verified"
                        : "Needs Check"}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
