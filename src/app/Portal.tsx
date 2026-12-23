"use client";
import { useState, useEffect, useRef } from "react";
import {
  type Vacancy,
  type Profile,
  type Application,
  type Applicant,
  labels,
  fields,
  empty,
  complete,
  money,
  stages,
} from "./market";
import {
  blank,
  refine,
  fit,
  discuss,
  coachDraft,
  command,
  matches,
} from "./speech";
import { Mic, say } from "./Mic";
import { request } from "./client";
import { Login } from "./Login";
import { resumePDF } from "./resume";

type Data = {
  jobs: Vacancy[];
  profile?: Profile;
  username?: string;
  saved?: string[];
  applications?: Application[];
};
const tabs = [
  "Find jobs",
  "Saved jobs",
  "My applications",
  "My profile",
] as const;
type Tab = (typeof tabs)[number];
const prompts = [
  "Aapka naam kya hai?",
  "Phone number ya email batayein",
  "Aap kis shehar mein hain?",
  "Kaunsa kaam chahte hain?",
  "Kahan kaam karna chahte hain?",
  "Apni padhai ke baare mein batayein",
  "Apna anubhav batayein",
  "Aapke skills kya hain?",
  "Kitni salary chahte hain?",
  "Kaunsi shift pasand hai?",
  "Kab shuru kar sakte hain?",
];
export function Resume({ profile }: { profile: Profile }) {
  return (
    <dl>
      {fields
        .filter((k) => profile[k])
        .map((k) => (
          <div key={k}>
            <dt>{labels[k]}</dt>
            <dd dir="auto">{profile[k]}</dd>
          </div>
        ))}
    </dl>
  );
}
function Enhance({ p, accept }: { p: Profile; accept: (s: string) => void }) {
  const [cloud, opt] = useState(false),
    [busy, wait] = useState(false),
    [draft, edit] = useState(""),
    [tip, note] = useState("");
  async function improve() {
    wait(true);
    const res = cloud
      ? await request({
          action: "coach",
          task: "resume",
          consent: true,
          experience: p.experience,
          skills: p.skills,
          target: p.role,
        }).catch(() => null)
      : null;
    const local = coachDraft(p);
    edit(res?.draft || local.draft);
    note(
      res?.draft
        ? "AI suggestion · " + res.tip
        : (cloud ? "Cloud unavailable · " : "") + "On device · " + local.tip,
    );
    wait(false);
  }
  return (
    <details className="coach">
      <summary>Improve experience</summary>
      <label>
        <input
          type="checkbox"
          checked={cloud}
          onChange={(e) => opt(e.target.checked)}
        />{" "}
        Use cloud AI for this draft
      </label>
      <p>
        Shares experience, skills and preferred roles with a model provider that
        may retain text for training. Remove personal details first. Local
        editing works on this device.
      </p>
      <button disabled={busy || !p.experience.trim()} onClick={improve}>
        {busy ? "Drafting…" : "Suggest edits"}
      </button>
      {!p.experience.trim() && <p>Add work experience to begin.</p>}
      {tip && (
        <>
          <p>{tip}</p>
          <textarea
            aria-label="Suggested experience"
            maxLength={500}
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <p>Check every claim. Save your profile after accepting.</p>
          <button
            disabled={busy || !draft.trim()}
            onClick={() => {
              accept(draft);
              note("");
            }}
          >
            Accept edits
          </button>{" "}
          <button onClick={() => note("")}>Discard</button>
        </>
      )}
    </details>
  );
}
function ProfileEditor({
  initial,
  hi,
  save,
  busy,
}: {
  initial: Profile;
  hi: boolean;
  save: (p: Profile) => void;
  busy: boolean;
}) {
  const [p, set] = useState(initial),
    [i, step] = useState(0);
  const [warning, warn] = useState("");
  const key = fields[i];
  const required = ["name", "contact", "role", "skills", "experience", "city"];
  const question = hi
    ? prompts[i]
    : "Tell me your " + labels[key].toLowerCase();
  function update(k: typeof key, text: string) {
    if (text.length > (k === "name" ? 80 : 500))
      return warn("Too long. Please try a shorter answer.");
    warn("");
    set({ ...p, [k]: text });
  }
  return (
    <div className="grid">
      <section>
        <small>
          Voice profile · {i + 1} / {fields.length}
        </small>
        <h1>{question}</h1>
        <p>
          Speak or type each answer. Check your contact details carefully. Leave
          optional fields blank if you prefer.
        </p>
        <label>
          {labels[key]} {required.includes(key) ? "*" : "(optional)"}
          <textarea
            rows={4}
            maxLength={key === "name" ? 80 : 500}
            value={p[key]}
            onChange={(e) => update(key, e.target.value)}
          />
        </label>
        <div className="actions">
          <Mic
            key={key}
            hi={hi}
            label="Dictate answer"
            onText={(s) => update(key, s)}
          />
          <button onClick={() => say(question, hi)}>Hear prompt</button>
        </div>
        <footer>
          <button disabled={!i} onClick={() => step(i - 1)}>
            Previous
          </button>
          <button
            className="primary"
            onClick={() => {
              if (i === fields.length - 1) save(p);
              else step(i + 1);
            }}
            disabled={busy}
          >
            {i === fields.length - 1 ? "Save profile" : "Next field →"}
          </button>
        </footer>
        {warning && <p role="alert">{warning}</p>}
        <p>
          Required for applications ·{" "}
          {required.map((k) => labels[k as typeof key]).join(", ")}. Enter
          “First job” if you’re starting out.
        </p>
        <button disabled={busy} onClick={() => save(p)}>
          Save profile now
        </button>
      </section>
      <section className="sheet">
        <Enhance
          key={JSON.stringify([p.experience, p.skills, p.role])}
          p={p}
          accept={(s) => update("experience", s)}
        />
        <small>Résumé preview</small>
        <p>Choose any field to edit it. Only saved details can be submitted.</p>
        {fields.map((k, n) => (
          <button
            key={k}
            className={"line " + (n === i ? "current" : "")}
            onClick={() => {
              step(n);
              window.scrollTo(0, 0);
            }}
          >
            <b>
              {labels[k]}
              {required.includes(k) ? " *" : ""}
            </b>
            <span>{p[k] || "Add"}</span>
          </button>
        ))}
        <button
          className="primary"
          disabled={!p.name.trim()}
          onClick={() =>
            resumePDF(p).catch(() =>
              warn("PDF export failed. Try another browser."),
            )
          }
        >
          Download résumé PDF ↓
        </button>
      </section>
    </div>
  );
}

export function Applicants({
  rows,
  reload,
}: {
  rows: Applicant[];
  reload: () => void;
}) {
  return (
    <section className="panel">
      <header>
        <h2>Applications · {rows.length}</h2>
        <button onClick={reload}>Refresh applications</button>
      </header>
      <p>
        Updating the stage changes what the candidate sees. No messages are
        sent.
      </p>
      {rows.map((a) => (
        <details key={a.ref}>
          <summary>
            {a.profile.name} · {a.stage} ·{" "}
            {new Date(a.created).toLocaleDateString()}{" "}
            {a.screening && "· Interview received"}
          </summary>
          <Resume profile={a.profile} />
          <div className="actions">
            <button
              onClick={() =>
                resumePDF(a.profile).catch(() => alert("PDF unavailable"))
              }
            >
              Download résumé
            </button>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const stage = new FormData(e.currentTarget).get("stage");
                try {
                  await request({ action: "stage", ref: a.ref, stage });
                  reload();
                } catch {
                  alert("Could not update. Refresh and try again.");
                }
              }}
            >
              <label>
                Application stage
                <select name="stage" defaultValue={a.stage}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button className="primary">Update stage</button>
            </form>
          </div>
          {a.screening?.entries.map((e, i) => (
            <article key={i}>
              <b>{e.question}</b>
              <p>{e.answer}</p>
            </article>
          ))}
        </details>
      ))}
    </section>
  );
}

function summary({ job: j, external }: Vacancy) {
  if (external)
    return [
      j.role,
      j.company,
      j.city,
      j.description,
      "Pay and experience not verified. Apply on employer site.",
    ].join(". ");
  return [
    j.role,
    j.company,
    j.city,
    money(j.salary) + " per month",
    j.shift + " shift",
    j.years ? j.years + " years minimum" : "Freshers welcome",
    j.description,
  ].join(". ");
}
function JobInfo({ item }: { item: Vacancy }) {
  const j = item.job;
  if (item.external)
    return (
      <>
        <small>{item.external.source} · External</small>
        <h2>{j.role}</h2>
        <p>
          {j.company} · {j.city}
        </p>
        <b>{j.description}</b>
        <p>Check pay, shifts and experience on the employer site.</p>
      </>
    );
  return (
    <>
      <h2>{j.role}</h2>
      <p>
        {j.company} · {j.city}
      </p>
      <b>{money(j.salary)} / month</b>
      <p>
        {j.shift} shift ·{" "}
        {j.years ? j.years + " years minimum" : "Freshers welcome"}
      </p>
      <p className="desc">{j.description}</p>
    </>
  );
}
export function Portal({ initial, focus }: { initial: Data; focus?: string }) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<Tab>("Find jobs");
  const [auth, setAuth] = useState(false),
    [hi, setHi] = useState(false);
  const [filters, setFilters] = useState(blank),
    [input, setInput] = useState("");
  const [saveAfterLogin, deferSave] = useState<string>();
  const [pending, choose] = useState<string>(),
    [review, show] = useState(false);
  const [message, tell] = useState(""),
    [busy, setBusy] = useState(false);
  const [single, only] = useState(focus);
  const {
    jobs: native,
    profile = empty,
    applications = [],
    saved = [],
    username,
  } = data;
  const [feed, receive] = useState<{
      jobs: Vacancy[];
      failed: number;
      stale?: boolean;
    }>(),
    [rank, sort] = useState(true),
    [limit, more] = useState(12);
  const [cloud, opt] = useState(false),
    [turns, chat] = useState<{ text: string; answer: string }[]>([]),
    [thinking, wait] = useState(false);
  const sequence = useRef(0);
  function resetChat() {
    sequence.current++;
    wait(false);
    chat([]);
    more(12);
  }
  useEffect(() => {
    fetch("/api/external")
      .then((r) => r.json())
      .then(receive)
      .catch(() => receive({ jobs: [], failed: 8 }));
  }, []);
  const jobs = [...native, ...(feed?.jobs || [])];
  function find(f: typeof blank, id?: string) {
    const list = jobs.filter(
      (j) =>
        (!id || j.id === id) &&
        (tab !== "Saved jobs" || saved.includes(j.id)) &&
        matches(j.job, f),
    );
    if (!username || !rank) return list;
    return list
      .map((j) => ({ j, score: fit(j.job, profile).score }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.j);
  }
  const item = jobs.find((j) => j.id === pending);
  const results = find(filters, single);
  async function search(s: string, spoken: boolean) {
    const token = ++sequence.current;
    setInput("");
    wait(cloud);
    const response = cloud
      ? await request({
          action: "coach",
          task: "chat",
          consent: true,
          text: s,
          hi,
          filters,
          history: turns.map((t) => t.text),
          results: results.slice(0, 3).map(summary),
        }).catch(() => null)
      : null;
    if (sequence.current !== token) return;
    wait(false);
    more(12);
    const local = response?.reply
      ? ""
      : discuss(
          s,
          results.map((j) => j.job),
          profile,
        );
    const f = response?.filters || (local ? filters : refine(s, filters));
    if (!local) only(undefined);
    setFilters(f);
    const found = local ? results : find(f);
    const answer =
      (response?.reply
        ? "AI · " + response.reply
        : (cloud ? "Cloud unavailable · " : "") +
          "On device · " +
          (local ||
            (found.length
              ? "Try “Compare these jobs” or “Why this job?”"
              : "Try removing a filter."))) +
      " · " +
      found.length +
      " matches";
    chat([...turns.slice(-2), { text: s, answer }]);
    tell("");
    if (spoken)
      say(
        [
          response?.reply || local,
          hi ? found.length + " नौकरी मिली।" : found.length + " jobs found.",
          ...found
            .slice(0, 3)
            .map((j, n) =>
              [
                n + 1,
                j.job.role,
                j.job.city,
                j.external ? "Employer site" : money(j.job.salary),
              ].join(", "),
            ),
        ]
          .filter(Boolean)
          .join(". "),
        hi,
      );
  }

  const applied = (id: string) => applications.some((a) => a.id === id);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  function top() {
    window.speechSynthesis?.cancel();
    window.scrollTo(0, 0);
  }
  function switchTo(t: Tab) {
    top();
    resetChat();
    choose(undefined);
    show(false);
    tell("");
    setTab(t);
    only(undefined);
    setFilters(blank);
    setInput("");
    if (!username && t !== "Find jobs") setAuth(true);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "401") {
        setAuth(true);
        show(false);
        choose(undefined);
      }
      tell(
        code === "409"
          ? "This job, profile or application changed. Refresh before continuing."
          : code === "429"
            ? "Please try again in ten minutes."
            : "Could not complete your request. Please retry.",
      );
      top();
    } finally {
      setBusy(false);
    }
  }
  function apply(j: Vacancy, d = data) {
    top();
    if (j.external) {
      choose(j.id);
      show(true);
      return;
    }
    tell("");
    choose(j.id);
    if (!d.username) {
      setAuth(true);
      return;
    }
    if (d.applications?.some((a) => a.id === j.id)) {
      switchTo("My applications");
      return;
    }
    if (!complete(d.profile || empty)) {
      setTab("My profile");
      tell(
        "Complete the required fields and save to review your application for " +
          j.job.role +
          ".",
      );
      return;
    }
    show(true);
  }
  function bookmark(j: Vacancy) {
    if (!username) {
      deferSave(j.id);
      top();
      setAuth(true);
      return;
    }
    const save = !saved.includes(j.id);
    run(async () => {
      await request({ action: "bookmark", id: j.id, save });
      setData({
        ...data,
        saved: save ? [...saved, j.id] : saved.filter((id) => id !== j.id),
      });
      tell(save ? "Saved to your account." : "Removed from saved jobs.");
    });
  }
  function send() {
    if (!review || !item || !complete(profile)) return;
    run(async () => {
      const { ref } = await request({
        action: "apply",
        id: item.id,
        confirmed: true,
        profile,
      });
      setData({
        ...data,
        applications: [
          {
            ...item,
            ref,
            created: new Date().toISOString(),
            stage: "Applied",
            screened: false,
          },
          ...applications,
        ],
      });
      switchTo("My applications");
      tell(
        "Application sent to " +
          item.job.company +
          ". You can take the voice interview below.",
      );
    });
  }
  function listen(s: string, spoken = false) {
    const c = command(s);
    if (review) {
      if (c.type === "confirm") send();
      else if (c.type === "cancel") {
        show(false);
        choose(undefined);
        tell("Application cancelled.");
      } else {
        top();
        tell("Nothing sent. Say “Confirm application” or “Cancel”.");
      }
      return;
    }
    if (c.type === "search") {
      void search(s, spoken);
      return;

      return;
    }
    if (c.type === "confirm" || c.type === "cancel") {
      tell("Choose a job before confirming.");
      return;
    }
    const j = results[c.index];
    if (!j) return tell("Choose a number shown in your results.");
    if (c.type === "read") say(summary(j), hi);
    if (c.type === "save") bookmark(j);
    if (c.type === "apply") apply(j);
  }
  if (auth)
    return (
      <Login
        candidate
        onBack={() => {
          deferSave(undefined);
          setAuth(false);
          setTab("Find jobs");
          choose(undefined);
        }}
        reload={async () => {
          try {
            const d: Data = await request({ action: "market" });
            if (
              saveAfterLogin &&
              [...d.jobs, ...(feed?.jobs || [])].some(
                (j) => j.id === saveAfterLogin,
              )
            ) {
              await request({
                action: "bookmark",
                id: saveAfterLogin,
                save: true,
              });
              d.saved = Array.from(
                new Set([...(d.saved || []), saveAfterLogin]),
              );
              tell("Job saved.");
            }
            setData(d);
            setAuth(false);
            deferSave(undefined);
            if (item && d.jobs.some((j) => j.id === item.id)) apply(item, d);
            else if (item) {
              choose(undefined);
              tell("This job is closed.");
            } else if (saveAfterLogin) return;
            else if (tab === "Find jobs")
              tell("Signed in. You can now save jobs and apply.");
          } catch {
            location.reload();
          }
        }}
      />
    );
  const notice = (
    <p role="status" className="notice">
      {message}
    </p>
  );
  return (
    <main className="market">
      <header>
        <strong>
          <span>▮▊▮</span> SwarScreen
        </strong>
        <div className="actions">
          <a href="#recruiter">I’m hiring ↗</a>
          {username ? (
            <button
              onClick={() =>
                run(async () => {
                  await request({ action: "logout" });
                  location.reload();
                })
              }
            >
              Sign out · {username}
            </button>
          ) : (
            <button onClick={() => setAuth(true)}>Candidate sign in</button>
          )}
        </div>
      </header>
      <nav>
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={!review && tab === t}
            onClick={() => switchTo(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      <div className="lang">
        <label>
          Voice language
          <select
            value={hi ? "hi" : "en"}
            onChange={(e) => setHi(e.target.value === "hi")}
          >
            <option value="en">Indian English</option>
            <option value="hi">Hindi / Hinglish</option>
          </select>
        </label>
        <span>
          Speech may be processed online by your browser. You can also type or
          use keyboard dictation.
        </span>
      </div>
      {notice}
      {review && item?.external ? (
        <section className="panel">
          <JobInfo item={item} />
          <p>
            Finish your application on {item.job.company}’s site. SwarScreen
            won’t send your profile or track the outcome.
          </p>
          <a href={item.external.url} target="_blank" rel="noopener noreferrer">
            Continue to employer ↗
          </a>{" "}
          <button
            onClick={() => {
              show(false);
              choose(undefined);
            }}
          >
            Back to jobs
          </button>
        </section>
      ) : review && item ? (
        <section className="panel">
          <small>Review before sending</small>
          <JobInfo item={item} />
          <h2>Your application</h2>
          <Resume profile={profile} />
          <p>
            Confirming shares all details above with this recruiter. Listings
            are self-reported. Never pay to apply.
          </p>
          <button
            onClick={() =>
              say(
                summary(item) +
                  ". " +
                  fields
                    .filter((k) => profile[k])
                    .map((k) => labels[k] + ". " + profile[k])
                    .join(". "),
                hi,
              )
            }
          >
            Read application aloud
          </button>
          <p>
            {hi
              ? "“आवेदन भेजो” ya “Cancel” boliye."
              : "Say “Confirm application” to send, or “Cancel”."}
          </p>
          <div className="actions">
            <Mic hi={hi} label="Voice confirmation" onText={listen} />
            <button disabled={busy} className="primary" onClick={send}>
              Confirm application
            </button>
            <button
              onClick={() => {
                top();
                show(false);
                setTab("My profile");
              }}
            >
              Edit profile
            </button>
            <button onClick={() => switchTo("Find jobs")}>Cancel</button>
          </div>
          <details>
            <summary>Use keyboard dictation instead</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                listen(
                  String(new FormData(e.currentTarget).get("confirmation")),
                );
              }}
            >
              <label>
                Dictate “Confirm application” or “Cancel”
                <input name="confirmation" required autoComplete="off" />
              </label>
              <button>Run command</button>
            </form>
          </details>
        </section>
      ) : tab === "My profile" ? (
        <ProfileEditor
          hi={hi}
          initial={profile}
          busy={busy}
          save={(p) =>
            run(async () => {
              const result = await request({ action: "profile", profile: p });
              const d = { ...data, profile: result.profile };
              setData(d);
              top();
              if (item) apply(item, d);
              else tell("Profile saved. Earlier applications stay unchanged.");
            })
          }
        />
      ) : tab === "My applications" ? (
        <section className="panel">
          <header>
            <h1>My applications</h1>
            <button
              onClick={() =>
                run(async () => {
                  setData(await request({ action: "market" }));
                  tell("Status refreshed.");
                })
              }
            >
              Refresh status
            </button>
          </header>
          {!applications.length && (
            <p>Applications you confirm will appear here.</p>
          )}
          {applications.map((a) => (
            <article key={a.id}>
              <small>
                {a.stage} · {new Date(a.created).toLocaleDateString()}
              </small>
              <JobInfo item={a} />
              {a.screened ? (
                <b>Interview submitted</b>
              ) : !a.active ? (
                <b>Listing closed</b>
              ) : (
                !["Hired", "Not selected"].includes(a.stage) && (
                  <a href={"#screen/" + a.id}>Take voice interview →</a>
                )
              )}
            </article>
          ))}
        </section>
      ) : (
        <>
          <section className="hero">
            <small>
              {tab === "Saved jobs" ? "Your shortlist" : "Voice job search"}
            </small>
            <h1>
              {tab === "Saved jobs"
                ? "Search saved jobs"
                : hi
                  ? "Bolkar naukri dhoondhein"
                  : "What work are you looking for?"}
            </h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                listen(input);
              }}
            >
              <div className="search">
                <input
                  aria-label="Job search or voice command"
                  placeholder={
                    hi ? "हैदराबाद में डिलीवरी जॉब" : "Delivery jobs in Hyderabad"
                  }
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button>Search</button>
                <Mic
                  hi={hi}
                  label={hi ? "Bolkar khojein" : "Speak"}
                  onText={(s) => listen(s, true)}
                />
              </div>
            </form>
            <p>
              {hi
                ? "“हैदराबाद में डिलीवरी जॉब” ya “पहली जॉब अप्लाई करो” boliye."
                : "Try “Delivery jobs in Hyderabad”, “Read job one”, “Save job two” or “Apply for job one”."}
            </p>
          </section>
          <section className="coach">
            <label>
              <input
                type="checkbox"
                checked={cloud}
                onChange={(e) => {
                  resetChat();
                  opt(e.target.checked);
                }}
              />{" "}
              Try cloud AI when available
            </label>
            <p>
              Shares your search conversation, filters and top listings with a
              provider that may retain text for training. Avoid personal
              details. On-device search and coaching work without cloud access.
            </p>
            <div aria-live="polite">
              {turns.map((t, n) => (
                <article key={n}>
                  <b>{t.text}</b>
                  <p>{t.answer}</p>
                </article>
              ))}
              {thinking && "Thinking…"}
            </div>
            <p>
              Try “Engineer jobs in Bengaluru”, then “Only remote”. Clear
              filters to start over.
            </p>
            <b>
              {[
                filters.q,
                filters.city,
                filters.salary && "Min ₹" + filters.salary + "/mo",
                filters.years && filters.years + " yr experience",
                filters.shift,
                filters.remote && "Remote",
              ]
                .filter(Boolean)
                .join(" · ")}
            </b>
          </section>
          <div className="actions">
            <label>
              <input
                type="checkbox"
                checked={filters.remote}
                onChange={(e) =>
                  setFilters({ ...filters, remote: e.target.checked })
                }
              />{" "}
              Remote only
            </label>
            {username && (
              <label>
                <input
                  type="checkbox"
                  checked={rank}
                  onChange={(e) => sort(e.target.checked)}
                />{" "}
                Best matches first · based on My profile
              </label>
            )}
          </div>
          <p>
            {!feed
              ? "Loading employer listings…"
              : feed.jobs.length +
                " external openings" +
                (feed.stale
                  ? " · Cached listings"
                  : feed.failed
                    ? " · Some boards unavailable"
                    : "")}{" "}
            · External jobs with unknown pay, shift or experience are excluded
            by those filters.
          </p>{" "}
          <details className="options">
            <summary>
              Filters · Location, pay, experience & shift{" "}
              {Object.values(filters).some(Boolean) ? "(active)" : ""}
            </summary>
            <section className="filters">
              {(["q", "city", "salary", "years", "shift"] as const).map(
                (k, i) => (
                  <label key={k}>
                    {
                      [
                        "Keywords",
                        "Location",
                        "Min ₹ / month",
                        "My years of experience",
                        "Shift",
                      ][i]
                    }
                    {k === "shift" ? (
                      <select
                        value={filters.shift}
                        onChange={(e) =>
                          setFilters({ ...filters, shift: e.target.value })
                        }
                      >
                        {["", "Day", "Night", "Flexible", "Rotating"].map(
                          (s) => (
                            <option key={s} value={s}>
                              {s || "Any"}
                            </option>
                          ),
                        )}
                      </select>
                    ) : (
                      <input
                        type={i >= 2 ? "number" : "text"}
                        min={0}
                        value={filters[k]}
                        onChange={(e) =>
                          setFilters({ ...filters, [k]: e.target.value })
                        }
                      />
                    )}
                  </label>
                ),
              )}
            </section>
          </details>
          <header>
            <h2 aria-live="polite">
              {results.length} {tab === "Saved jobs" ? "saved" : "open"}{" "}
              {results.length === 1 ? "job" : "jobs"}
            </h2>
            <button
              onClick={() => {
                setFilters(blank);
                resetChat();
                setInput("");
                only(undefined);
                tell("");
              }}
            >
              Clear filters
            </button>
          </header>
          {!results.length && (
            <section className="panel">
              <b>
                {single
                  ? "This job may be closed or filtered out."
                  : !jobs.length
                    ? "No public openings yet."
                    : tab === "Saved jobs" && !saved.length
                      ? "Save a job to see it here."
                      : "No jobs match these filters."}
              </b>
              <p>
                {!jobs.length
                  ? "Check back when recruiters publish new roles."
                  : "Try another search or clear your filters."}
              </p>
              <a href="#recruiter">Post a job →</a>
            </section>
          )}
          <div className="cards">
            {results.slice(0, limit).map((j, i) => (
              <section key={j.id}>
                <header>
                  <small>Job {i + 1}</small>
                  <button onClick={() => say(summary(j), hi)}>
                    Read aloud
                  </button>
                </header>
                <JobInfo item={j} />
                {username && rank && (
                  <p className="match">
                    {fit(j.job, profile).reasons.join(" · ")}
                  </p>
                )}
                <div className="actions">
                  <button className="primary" onClick={() => apply(j)}>
                    {j.external
                      ? "Apply externally ↗"
                      : applied(j.id)
                        ? "View application"
                        : "Apply"}
                  </button>
                  <button disabled={busy} onClick={() => bookmark(j)}>
                    {saved.includes(j.id) ? "Unsave" : "Save job"}
                  </button>
                  <Mic
                    hi={hi}
                    label={"Voice · " + (i + 1)}
                    onText={(s) => {
                      if (
                        /^(apply|apply for this job|apply karo|अप्लाई करो|इस जॉब के लिए अप्लाई करो)[.!।]?$/i.test(
                          s,
                        )
                      )
                        apply(j);
                      else
                        tell(
                          "Say “Apply” on this job, or use the search microphone.",
                        );
                    }}
                  />
                </div>
              </section>
            ))}
          </div>
          {results.length > limit && (
            <button onClick={() => more(limit + 12)}>Show more jobs</button>
          )}
          <p>
            Job details are provided by recruiters. Verify the employer and
            never pay a fee to apply.
          </p>
        </>
      )}
    </main>
  );
}
