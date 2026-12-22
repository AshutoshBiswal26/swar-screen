"use client";

import { useEffect, useRef, useState } from "react";
import {
  languages,
  questions,
  followUp,
  type Entry,
  type Job,
  type Report,
} from "./screen";

interface Recorder {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult(event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }): void;
  onerror(): void;
  onend(): void;
}
type SpeechConstructor = new () => Recorder;
import { request } from "./client";
import { Login } from "./Login";
import { Portal, Applicants } from "./Portal";
import type { Applicant, Post } from "./market";
type Listing = { id: string; job: Job & Partial<Post>; active: boolean };
function Account({ username }: { username: string }) {
  return (
    <header>
      <strong>SwarScreen</strong>
      <a href="#">Find jobs</a>
      <a href="#recruiter">My interviews</a>
      <button
        onClick={async () => {
          try {
            await request({ action: "logout" });
            location.replace(location.pathname);
            location.reload();
          } catch {
            alert("Sign out failed. Please retry.");
          }
        }}
      >
        Sign out · {username}
      </button>
    </header>
  );
}

function Setup({ jobs, username }: { jobs: Listing[]; username: string }) {
  const [role, setRole] = useState("Delivery Executive");
  const [city, setCity] = useState("Hyderabad");
  const [hi, setHi] = useState(true);
  const [status, setStatus] = useState("");
  const [publish, setPublish] = useState(false);
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [salary, setSalary] = useState("");
  const [years, setYears] = useState("0");
  const [shift, setShift] = useState("Day");
  async function create() {
    setStatus("Creating…");
    try {
      const { id } = await request({
        action: "create",
        role,
        city,
        hi,
        published: publish,
        company,
        description,
        salary: Number(salary),
        years: Number(years),
        shift,
      });
      location.hash = "review/" + id;
    } catch {
      setStatus("Could not create links. Please retry.");
    }
  }
  return (
    <main>
      <Account username={username} />
      {jobs.length > 0 && (
        <section className="panel">
          <small>My interviews</small>
          {jobs.map(({ id, job, active }) => (
            <article key={id}>
              <a href={"#review/" + id}>
                {job.role} · {job.city}
              </a>{" "}
              ·{" "}
              {active ? (job.published ? "Public job" : "Link only") : "Closed"}{" "}
              · {id.slice(-6)}
            </article>
          ))}
        </section>
      )}
      <section className="panel">
        <small>Recruiter workspace</small>
        <h1>{publish ? "Post a public job" : "Set up a voice interview"}</h1>
        <p>
          Share one link with multiple candidates. Each person can speak or type
          in Hindi or English.
        </p>
        <label className="auto">
          <input
            type="checkbox"
            checked={publish}
            onChange={(e) => setPublish(e.target.checked)}
          />{" "}
          Publish on the public job board
        </label>
        <p>
          {publish
            ? "Anyone can see this listing. Keep private contact details out of the description."
            : "Only people with your interview link can see this role."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <fieldset disabled={status === "Creating…"}>
            <label>
              Role
              <input
                maxLength={80}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </label>
            <label>
              City
              <input
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            <label>
              Default language
              <select
                value={languages[hi ? 0 : 1]}
                onChange={(e) => setHi(e.target.value === languages[0])}
              >
                {languages.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          </fieldset>
          {publish && (
            <>
              <fieldset>
                <label>
                  Company
                  <input
                    required
                    maxLength={80}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </label>
                <label>
                  Monthly pay (₹)
                  <input
                    required
                    type="number"
                    min={1}
                    max={10000000}
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                  />
                </label>
                <label>
                  Minimum years of experience
                  <input
                    required
                    type="number"
                    min={0}
                    max={60}
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                  />
                </label>
                <label>
                  Shift
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                  >
                    {["Day", "Night", "Flexible", "Rotating"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </fieldset>
              <label>
                Job description and requirements
                <textarea
                  required
                  rows={4}
                  maxLength={1200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </>
          )}
          <h2>Interview preview</h2>
          {questions(role, city, hi).map(([topic, q]) => (
            <article key={topic}>
              <b>{topic}</b>
              <p>{q}</p>
            </article>
          ))}
          <p>
            Each answer can trigger one optional follow-up. Results are saved to
            your recruiter account.
          </p>
          <button
            className="primary"
            disabled={
              !role.trim() ||
              !city.trim() ||
              (publish && (!description.trim() || !company.trim())) ||
              status === "Creating…"
            }
          >
            {publish ? "Publish job →" : "Create interview links →"}
          </button>
        </form>
        <p role="status">{status}</p>
      </section>
    </main>
  );
}

function Share({ url, label }: { url: string; label: string }) {
  const [status, setStatus] = useState("");
  return (
    <div className="share">
      <label>
        {label}
        <input readOnly value={url} onFocus={(e) => e.target.select()} />
      </label>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setStatus("Copied");
          } catch {
            setStatus("Select the link and copy manually.");
          }
        }}
      >
        Copy {label.toLowerCase()}
      </button>
      <span role="status">{status}</span>
    </div>
  );
}

function Dashboard({
  applicants,
  job,
  id,
  reports,
  reload,
  active,
  username,
}: {
  applicants: Applicant[];
  active: boolean;
  username: string;
  job: Job & Partial<Post>;
  id: string;
  reports: Report[];
  reload: () => void;
}) {
  const invite = location.origin + location.pathname + "#join/" + id;
  return (
    <main>
      <Account username={username} />
      <div className="grid">
        <section>
          <small>Recruiter workspace</small>
          <h1>
            {job.role} · {job.city}
          </h1>
          {active ? (
            <>
              {job.published ? (
                <>
                  <Share
                    label="Job application link"
                    url={location.origin + location.pathname + "#job/" + id}
                  />
                  <p>
                    Share this link to collect applications and linked
                    interviews.
                  </p>
                  <Share label="Interview only" url={invite} />
                </>
              ) : (
                <Share label="Candidate link" url={invite} />
              )}
              <a href={invite} target="_blank" rel="noreferrer">
                Open candidate interview ↗
              </a>
              {["localhost", "127.0.0.1", "[::1]"].includes(
                location.hostname,
              ) && (
                <p role="alert">
                  Local preview only. Create links on a reachable HTTPS host for
                  other devices.
                </p>
              )}
            </>
          ) : (
            <p>Interview closed. This link no longer accepts submissions.</p>
          )}
        </section>
        <aside>
          <small>Recruiter access</small>
          <p>
            Only your signed-in account can view these results. Closing
            permanently stops new submissions and keeps existing answers.
          </p>
          {active && (
            <button
              onClick={async () => {
                if (
                  !confirm(
                    "Close this interview permanently? Candidates will no longer be able to submit.",
                  )
                )
                  return;
                try {
                  await request({ action: "close", id });
                  reload();
                } catch {
                  alert("Could not close. Please retry.");
                }
              }}
            >
              {job.published ? "Close job and interview" : "Close interview"}
            </button>
          )}
        </aside>
      </div>
      {job.published && <Applicants rows={applicants} reload={reload} />}
      <section className="panel">
        <header>
          <b>Standalone interviews · {reports.length}</b>
          <button onClick={reload}>Refresh results</button>
        </header>
        {!reports.length && (
          <p>Submitted interviews will appear here when you refresh.</p>
        )}
        {reports.map((r, i) => (
          <details key={i}>
            <summary>
              {r.name} · {r.language} · {new Date(r.time).toLocaleString()}
            </summary>
            {r.entries.map((e, j) => (
              <article key={j}>
                <b>{e.question}</b>
                <p dir="auto">{e.answer}</p>
              </article>
            ))}
          </details>
        ))}
      </section>
    </main>
  );
}

export default function Home() {
  const [screen, setScreen] = useState<React.ReactNode>(null);
  useEffect(() => {
    let version = 0;
    async function load() {
      const current = ++version;
      const hash = location.hash;
      setScreen(null);
      try {
        if (
          hash &&
          hash !== "#recruiter" &&
          !/^#(join|review|job|screen)\/[a-f0-9]{48}$/.test(hash)
        )
          throw Error();
        const [mode, id] = hash.slice(1).split("/");
        if (!hash || mode === "job") {
          const data = await request({ action: "market" });
          if (current === version)
            setScreen(<Portal key={hash} initial={data} focus={id} />);
          return;
        }
        const action =
          mode === "recruiter"
            ? "list"
            : mode === "join"
              ? "open"
              : mode === "screen"
                ? "screening"
                : "review";
        const data = await request({ action, id });
        if (current !== version) return;
        setScreen(
          mode === "recruiter" ? (
            <Setup jobs={data.jobs} username={data.username} />
          ) : mode === "review" ? (
            <Dashboard
              job={data.job}
              applicants={data.applicants}
              id={id}
              active={data.active}
              username={data.username}
              reports={data.reports}
              reload={load}
            />
          ) : (
            <Interview
              key={hash}
              id={id}
              job={data.job}
              applicant={data.name}
            />
          ),
        );
      } catch (err) {
        if (current !== version) return;
        if (err instanceof Error && err.message === "401")
          return setScreen(
            <Login candidate={hash.startsWith("#screen/")} reload={load} />,
          );
        setScreen(
          <main>
            <h1>Interview unavailable</h1>
            <p>
              Check the link and your account, or try again. This interview may
              be closed.
            </p>
            <button onClick={load}>Retry</button> <a href="#">Home</a>
          </main>,
        );
      }
    }
    window.addEventListener("hashchange", load);
    void load();
    return () => {
      version++;
      window.removeEventListener("hashchange", load);
    };
  }, []);
  return screen ?? <main role="status">Opening SwarScreen…</main>;
}

function Interview({
  id,
  job,
  applicant,
}: {
  id: string;
  job: Job;
  applicant?: string;
}) {
  const { role, city } = job;
  const [hi, setHi] = useState(job.hi);
  const [name, setName] = useState(applicant || "");
  const attempt = useRef("");
  const [extra, setExtra] = useState(false);
  const [extras, setExtras] = useState(["", "", ""]);
  const [auto, setAuto] = useState(false);
  const [answers, setAnswers] = useState(["", "", ""]);
  const [index, setIndex] = useState(0);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<Recorder | null>(null);
  const pending = useRef(false);
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const language = languages[hi ? 0 : 1];
  const locale = hi ? "hi-IN" : "en-IN";
  const prompts = questions(role.trim(), city.trim(), hi);
  const ready = !!name.trim();
  const follow = index < 3 ? followUp(role, index, answers[index], hi) : "";
  const prompt = extra ? follow : prompts[index]?.[1];
  const draft = (extra ? extras : answers)[index];
  const started = answers.some(Boolean) || extras.some(Boolean);
  const done = entries.length > 0;
  const locked = busy || listening;
  const count = answers.filter((a) => a.trim()).length;

  useEffect(
    () => () => {
      const rec = active.current;
      active.current = null;
      rec?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  function change(value: string) {
    const update = (prev: string[]) =>
      prev.map((a, i) => (i === index ? value : a));
    if (extra) setExtras(update);
    else {
      setAnswers(update);
      setExtras((prev) => prev.map((a, i) => (i === index ? "" : a)));
    }
    setError("");
  }

  function navigate(i: number, more = false) {
    window.speechSynthesis?.cancel();
    setError("");
    setIndex(i);
    setExtra(more);
    if (auto && i < 3) play(more ? follow : prompts[i][1]);
  }

  function play(text: string) {
    if (!window.speechSynthesis) {
      setError(
        t(
          "Playback unavailable. Read the question above.",
          "Audio nahi chal raha. Upar sawaal padhein.",
        ),
      );
      return;
    }
    window.speechSynthesis.cancel();
    const audio = new SpeechSynthesisUtterance(text);
    audio.lang = locale;
    window.speechSynthesis.speak(audio);
  }

  function record() {
    if (active.current) {
      active.current.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    setError("");
    const w = window as Window & {
      SpeechRecognition?: SpeechConstructor;
      webkitSpeechRecognition?: SpeechConstructor;
    };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    const failure = t(
      "Couldn’t capture speech. Check microphone access, retry or type your answer.",
      "Awaaz nahi mili. Mic permission check karein, phir bolen ya type karein.",
    );
    if (!Recognition)
      return setError(
        t(
          "Voice input unavailable in this browser. Please type.",
          "Is browser mein mic nahi chalega. Type karein.",
        ),
      );
    try {
      const rec = new Recognition();
      active.current = rec;
      rec.lang = locale;
      let received = false;
      rec.onresult = (event) => {
        if (active.current !== rec) return;
        const text = event.results[0]?.[0]?.transcript.trim();
        if (!text) return;
        received = true;
        const combined = [draft, text].filter(Boolean).join(" ");
        if (combined.length > 1500)
          setError(
            t(
              "Answer too long. Try a shorter recording.",
              "Chhota jawaab record karein.",
            ),
          );
        else change(combined);
      };
      rec.onend = rec.onerror = () => {
        if (active.current !== rec) return;
        if (!received) setError(failure);
        active.current = null;
        setListening(false);
      };
      setListening(true);
      rec.start();
    } catch {
      active.current = null;
      setListening(false);
      setError(failure);
    }
  }

  function advance() {
    if (locked || !ready || !answers[index].trim()) return;
    if (!extra && follow) return navigate(index, true);
    navigate(index + 1);
  }

  async function submit() {
    if (pending.current || locked || !ready || count !== 3) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      attempt.current ||= Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
      const data = await request({
        action: "submit",
        linked: !!applicant,
        id,
        name,
        hi,
        answers,
        extras,
        attempt: attempt.current,
      });
      setEntries(data.entries);
    } catch (err) {
      setError(
        err instanceof Error && err.message === "409"
          ? t(
              "This interview was already received. Changes were not saved.",
              "Interview pehle mil chuka hai. Badlaav save nahi hue.",
            )
          : t(
              "Couldn’t finish. Your answers are still here. Try again.",
              "Jawaab yahin hain. Dobara koshish karein.",
            ),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function download() {
    const report = [
      `SwarScreen • ${name} • ${role} • ${city} • ${language}`,
      "Self-reported answers • Recruiter review required",
      ...entries.map((e) => [e.topic, e.question, e.answer].join("\n")),
    ].join("\n\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\uFEFF", report], { type: "text/plain;charset=utf-8" }),
    );
    link.download = "SwarScreen-interview.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <main>
      <header>
        <strong>
          <span aria-hidden>▮▊▮</span> SwarScreen
        </strong>
        {applicant && <a href="#">Back to jobs</a>}
        <button
          disabled={locked || !started || (!!applicant && done)}
          onClick={() => {
            if (
              !confirm(
                t(
                  "Clear all answers and start again?",
                  "Saare jawaab hata kar phir se shuru karein?",
                ),
              )
            )
              return;
            navigate(0);
            setName(applicant || "");
            setExtras(["", "", ""]);
            attempt.current = "";
            setAnswers(["", "", ""]);
            setEntries([]);
          }}
        >
          {t("Start over", "Phir se shuru karein")}
        </button>
      </header>
      <fieldset disabled={locked || done}>
        <label>
          {t("Your name or candidate ID", "Naam ya candidate ID")}
          <input
            readOnly={!!applicant}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Language
          <select
            disabled={started}
            value={language}
            onChange={(e) => {
              setHi(e.target.value === languages[0]);
              setError("");
            }}
          >
            {languages.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="auto">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              if (e.target.checked && prompt) play(prompt);
              else window.speechSynthesis?.cancel();
            }}
          />
          {t("Read questions aloud", "Sawaal bolkar sunayein")}
        </label>
      </fieldset>
      <p>
        {role} · {city} ·{" "}
        {t(
          "Three topics with optional follow-ups. Only submitted text is saved by SwarScreen.",
          "Teen sawaal aur kuch optional sawaal. SwarScreen sirf submit kiya hua text save karta hai.",
        )}
      </p>
      <div className="grid" lang={hi ? "hi-Latn" : "en"}>
        <section aria-live="polite">
          {done ? (
            <>
              <small>3 / 3 · {t("Complete", "Poora hua")}</small>
              <h1>{t("Sent to recruiter", "Recruiter ko bhej diya")}</h1>
              <p>
                {t(
                  "These answers are self-reported. Download before closing or resetting this page.",
                  "Yeh aapke diye hue jawaab hain. Page band ya reset karne se pehle download karein.",
                )}
              </p>
              <button className="primary" onClick={download}>
                {t("Download interview", "Interview download karein")} ↓
              </button>
            </>
          ) : index === 3 ? (
            <>
              <small>3 / 3</small>
              <h1>{t("Review your answers", "Apne jawaab check karein")}</h1>
              <p>
                {t(
                  "Submitting saves your name and answers on the server for the recruiter to review.",
                  "Submit karne par naam aur jawaab recruiter ke liye server par save honge.",
                )}
              </p>
              {error && <p role="alert">{error}</p>}
              <button
                className="primary"
                disabled={!ready || busy}
                onClick={submit}
              >
                {busy ? "…" : t("Submit interview", "Interview bhejein")}
              </button>
            </>
          ) : (
            <>
              <small>
                {t("Question", "Sawaal")} {index + 1} / 3 · {prompts[index][0]}{" "}
                {extra &&
                  t("· Optional follow-up", "· Ek aur sawaal (optional)")}
              </small>
              <h1>{prompt}</h1>
              {!ready && (
                <p>
                  {t(
                    "Enter your name or ID above to begin.",
                    "Pehle upar apna naam ya ID likhein.",
                  )}
                </p>
              )}
              <button disabled={locked || !ready} onClick={() => play(prompt)}>
                ▷ {t("Hear question", "Sawaal sunein")}
              </button>
              <textarea
                aria-label={t("Your answer", "Aapka jawaab")}
                disabled={locked || !ready}
                rows={4}
                maxLength={1500}
                placeholder={t(
                  "Type here or use the microphone…",
                  "Yahaan likhein ya mic se bolen…",
                )}
                value={draft}
                onChange={(e) => change(e.target.value)}
              />
              <p>
                {t(
                  "Check and edit your words before continuing. Your browser may process speech online.",
                  "Aage badhne se pehle jawaab check aur edit karein. Browser aapki awaaz online process kar sakta hai.",
                )}
              </p>
              {error && <p role="alert">{error}</p>}
              <footer>
                <button disabled={busy || !ready} onClick={record}>
                  {listening
                    ? t("■ Stop listening", "■ Mic rokein")
                    : t("● Use mic", "● Mic se bolen")}
                </button>
                <button
                  className="primary"
                  disabled={locked || !ready || !answers[index].trim()}
                  onClick={advance}
                >
                  {busy
                    ? "…"
                    : extra && !draft.trim()
                      ? t("Skip", "Chhodein")
                      : index === 2 && (extra || !follow)
                        ? t("Review", "Check karein")
                        : t("Next", "Aage")}{" "}
                  →
                </button>
              </footer>
            </>
          )}
        </section>
        <aside>
          <small>
            {t("Interview notes", "Jawaab")} · {count}/3
          </small>
          {prompts.map(([topic], i) => (
            <article key={topic}>
              <b>
                {i + 1}. {topic}
              </b>
              <p dir="auto">
                {answers[i] || t("Awaiting answer", "Jawaab baaki hai")}
              </p>
              {extras[i]?.trim() && (
                <>
                  <b>{followUp(role, i, answers[i], hi)}</b>
                  <p>{extras[i]}</p>
                </>
              )}
              {!done && (i !== index || extra) && (i < index || answers[i]) && (
                <button disabled={locked} onClick={() => navigate(i)}>
                  {t("Edit", "Badlein")} · {topic}
                </button>
              )}
            </article>
          ))}
        </aside>
      </div>
    </main>
  );
}
