import type { Post, Profile } from "./market";

export const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 2406))
    .replace(/[.,!?।₹]/g, "")
    .trim()
    .replace(/\s+/g, " ");
const hindi: Record<string, string> = {
  डिलीवरी: "delivery",
  ड्राइवर: "driver",
  वेयरहाउस: "warehouse",
  सेल्स: "sales",
  हैदराबाद: "hyderabad",
  पुणे: "pune",
  मुंबई: "mumbai",
  बेंगलुरु: "bengaluru",
  बैंगलोर: "bengaluru",
  दिल्ली: "delhi",
  चेन्नई: "chennai",
  कोलकाता: "kolkata",
  बेंगलुरू: "bengaluru",
  हजार: "thousand",
  हज़ार: "thousand",
  hazaar: "thousand",
  hazar: "thousand",
  पच्चीस: "25",
  बीस: "20",
  तीस: "30",
  पंद्रह: "15",
  gurgaon: "gurugram",
  bangalore: "bengaluru",
  bombay: "mumbai",
  नाइट: "night",
  डे: "day",
  फ्रेशर: "fresher",
  दो: "2",
  एक: "1",
  साल: "years",
  saal: "years",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  ten: "10",
  fifteen: "15",
  twenty: "20",
  thirty: "30",
  forty: "40",
  fifty: "50",
};
const normalize = (s: string) =>
  clean(s.replace(/[-()/]/g, " "))
    .split(" ")
    .map((t) => (Object.prototype.hasOwnProperty.call(hindi, t) ? hindi[t] : t))
    .join(" ");
export const blank = {
  q: "",
  city: "",
  salary: "",
  years: "",
  shift: "",
  remote: false,
};
export type Filters = typeof blank;
export function parseSearch(input: string) {
  const f = { ...blank };
  let text = normalize(input).replace(
    /\b(20|30|40|50) ([1-5]) thousand/g,
    (_, a, b) => String(Number(a) + Number(b)) + " thousand",
  );
  text = text
    .replace(/\b(\d+)\s*(?:years?|yrs?)\b/, (_, n) => {
      f.years = n;
      return " ";
    })
    .replace(/\b(\d+)\s*(thousand|k)\b|\b(\d{4,7})\b/, (_, a, _b, c) => {
      f.salary = String(c || Number(a) * 1000);
      return " ";
    })
    .replace(/no experience|freshers?|entry level|बिना अनुभव/g, () => {
      f.years = "0";
      return " ";
    })
    .replace(/\b(day|night|rotating|flexible)\b/, (_, s) => {
      f.shift = s[0].toUpperCase() + s.slice(1);
      return " ";
    });
  const ignore = new Set(
    "i me my a an want find show search for in at near of with jobs job work looking need hiring please the rupees paying above over and salary month per minimum least experience shifts shift up to or more than mujhe mein me chahiye dikhao dhundo naukri ka ki ke liye se kam zyada वाली मुझे चाहिए में काम जॉब जॉब्स नौकरी दिखाओ की का के लिए से ऊपर रुपये सैलरी वेतन तक वाला चाहिए ढूंढो काम वाला वाले ढूंढिए रूपये".split(
      " ",
    ),
  );
  f.q = text
    .split(/\s+/)
    .filter((w) => w && !ignore.has(w))
    .join(" ");
  return f;
}
export function matches(j: Post, f: Filters) {
  const hay = normalize([j.role, j.city, j.company, j.description].join(" "));
  return (
    normalize(f.q)
      .split(/\s+/)
      .every((s) => hay.includes(s)) &&
    normalize(j.city).includes(normalize(f.city)) &&
    j.salary >= Number(f.salary) &&
    (f.years === "" || (j.years >= 0 && j.years <= Number(f.years))) &&
    (!f.remote || /\bremote\b|work from home/.test(hay)) &&
    (!f.shift || f.shift === j.shift)
  );
}
export function command(input: string) {
  const s = clean(input);
  if (
    /^(confirm application|submit application|आवेदन भेजें|आवेदन भेजो|avedan bhejo|application bhejo|एप्लीकेशन भेजो)$/.test(
      s,
    )
  )
    return { type: "confirm" } as const;
  if (/^(cancel|go back|रद्द करो|वापस)$/.test(s))
    return { type: "cancel" } as const;
  const m = s.match(
    /^(apply|save|read)(?: for)?(?: (?:job|number|the))* (first|second|third|one|two|three|four|five|\d+)(?: job)?$|^(पहली|दूसरी|तीसरी|pehli|dusri|teesri|\d+)(?: नौकरी| जॉब| job)?(?: के लिए| में| पर)? (अप्लाई|आवेदन|apply|सेव|save|पढ़ो)(?: करो| karo)?$|^(अप्लाई|सेव) (?:जॉब )?(\d+)(?: करो)?$/,
  );
  if (m) {
    const words: Record<string, number> = {
      first: 1,
      second: 2,
      third: 3,
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      पहली: 1,
      दूसरी: 2,
      तीसरी: 3,
      pehli: 1,
      dusri: 2,
      teesri: 3,
    };
    const n = m[2] || m[3] || m[6],
      verb = m[1] || m[4] || m[5];
    return {
      type: /save|सेव/.test(verb)
        ? "save"
        : /read|पढ़ो/.test(verb)
          ? "read"
          : "apply",
      index: (words[n] || Number(n)) - 1,
    } as const;
  }
  return { type: "search", filters: parseSearch(input) } as const;
}
export function refine(input: string, previous: Filters) {
  const t = normalize(input);
  if (!t || /^(reset|clear filters|start over|show all jobs)$/.test(t))
    return blank;
  const city = t.match(
    /\b(mumbai|delhi|chennai|hyderabad|bengaluru|pune|gurugram|noida|kolkata|ahmedabad|jaipur|kochi|indore|goa|lucknow|surat)\b/,
  )?.[0];
  const lpa = t.match(/\b(\d+) lpa\b/);
  const f = parseSearch(
    t
      .replace(city || "", " ")
      .replace(lpa?.[0] || "", " ")
      .replace(
        /\b(work from home|remote|only|instead|now|those|ones|what about|anywhere|any city|also|include office|any shift|any pay|new search)\b|सिर्फ|रिमोट/g,
        " ",
      ),
  );
  const base = t.includes("new search") ? blank : previous;
  return {
    q: f.q || base.q,
    city: /anywhere|any city/.test(t) ? "" : city || base.city,
    salary: lpa
      ? String(Math.ceil((Number(lpa[1]) * 100000) / 12))
      : t.includes("any pay")
        ? ""
        : f.salary || base.salary,
    years: f.years || base.years,
    shift: t.includes("any shift") ? "" : f.shift || base.shift,
    remote: t.includes("include office")
      ? false
      : base.remote || /\bremote\b|work from home|रिमोट/.test(t),
  };
}
export function fit(j: Post, p: Profile) {
  const words = (s: string) =>
    normalize(s.replace(/[,;:]|\band\b/gi, " "))
      .split(" ")
      .filter((w) => w.length > 1);
  const title = words(j.role),
    terms = new Set([...title, ...words(j.description)]);
  const roles = words(p.role),
    skills = [...new Set(words(p.skills))].filter((w) => terms.has(w));
  const reasons: string[] = [];
  let score = 0;
  const overlap = roles.filter((w) => title.includes(w));
  if (overlap.length) {
    score += (40 * overlap.length) / roles.length;
    reasons.push("Role · " + overlap.join(" "));
  }
  if (skills.length) {
    score += Math.min(30, 10 * skills.length);
    reasons.push("Skills · " + skills.slice(0, 3).join(", "));
  }
  if (
    (p.locations || p.city)
      .split(/[,;/]|\band\b/i)
      .some(
        (s) =>
          s.trim() &&
          normalize(j.city + " " + j.description).includes(normalize(s)),
      )
  ) {
    score += 20;
    reasons.push("Preferred location");
  }
  const pay = parseSearch(p.salary).salary;
  if (pay && j.salary) {
    if (j.salary >= Number(pay)) {
      score += 10;
      reasons.push("Meets pay target");
    } else {
      score -= 15;
      reasons.push("Below pay target");
    }
  }
  if (j.shift && normalize(p.shifts).includes(normalize(j.shift))) {
    score += 10;
    reasons.push("Preferred shift");
  }
  return { score, reasons };
}
export function polish(value: string) {
  const text = value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
  return (text + (/[.!?।]$/.test(text) ? "" : ".")).slice(0, 500);
}

// Small nearest-neighbour classifier. TF-IDF reduces the weight of words
// shared across examples. Low-confidence turns go to normal filter parsing.
const examples = {
  compare: [
    "compare these jobs",
    "compare first and second",
    "how do they compare",
    "compare the top two",
    "compare them",
    "दोनों में अंतर",
  ],
  match: [
    "why this job",
    "why does this match my profile",
    "which job suits me",
    "why is this a good fit",
    "why the second one",
    "why was this recommended",
  ],
  pay: [
    "which pays most",
    "highest paying job",
    "what is the salary",
    "how much does it pay",
    "tell me about the pay",
    "how much do they offer",
    "कितनी सैलरी है",
  ],
  detail: [
    "tell me more about the first job",
    "what about job two",
    "more details",
    "describe the second one",
    "tell me about this one",
    "पहली नौकरी बताओ",
  ],
  help: [
    "how do i apply",
    "how can i apply for this",
    "what do i do next",
    "how to apply",
    "अप्लाई कैसे करें",
  ],
};
const tokens = (value: string) => [
  ...new Set(
    normalize(value)
      .split(" ")
      .filter(
        (w) =>
          w &&
          ![
            "the",
            "a",
            "in",
            "to",
            "job",
            "jobs",
            "1",
            "2",
            "3",
            "first",
            "second",
            "third",
            "this",
            "these",
          ].includes(w),
      ),
  ),
];
const corpus = Object.entries(examples).flatMap(([intent, rows]) =>
  rows.map((row) => ({ intent, words: tokens(row) })),
);
const weight = (word: string) =>
  1 +
  Math.log(
    (1 + corpus.length) /
      (1 + corpus.filter((row) => row.words.includes(word)).length),
  );
function classify(text: string) {
  const query = tokens(text);
  let best = 0.58,
    kind = "";
  const length = (words: string[]) =>
    Math.sqrt(words.reduce((n, w) => n + weight(w) ** 2, 0));
  const size = length(query);
  if (!size) return "";
  for (const { intent, words } of corpus) {
    const common = words.filter((w) => query.includes(w));
    if (
      common.length < 2 &&
      !["compare", "details", "describe", "recommended", "why"].includes(
        common[0],
      )
    )
      continue;
    const score = length(common) ** 2 / (size * length(words));
    if (score > best) {
      best = score;
      kind = intent;
    }
  }
  return kind;
}
export function discuss(text: string, list: Post[], profile: Profile) {
  const intent = classify(text);
  if (!intent) return "";
  const n = normalize(text).match(/\b(\d+)\b/)?.[1];
  const index = n
    ? Number(n) - 1
    : /second|दूसरी/i.test(text)
      ? 1
      : /third|तीसरी/i.test(text)
        ? 2
        : 0;
  const j = list[index];
  if (!j) return "Choose a job number from your current results.";
  const pay = (x: Post) =>
    x.salary
      ? "₹" + x.salary.toLocaleString("en-IN") + "/month"
      : "pay unlisted";
  const description = (x: Post) =>
    [x.role, x.company, x.city, pay(x), x.shift, x.description.slice(0, 120)]
      .filter(Boolean)
      .join(" · ");
  if (intent === "compare")
    return list.length < 2
      ? "I need two results to compare. Try clearing a filter."
      : list
          .slice(0, 2)
          .map((x, i) => i + 1 + ". " + description(x))
          .join(" / ");
  if (intent === "match")
    return (
      j.role +
      " — " +
      (fit(j, profile).reasons.join(", ") ||
        "No clear match yet. Check your skills and preferences in My profile.")
    );
  if (intent === "pay") {
    if (/most|highest/i.test(text)) {
      const high = list.reduce((a, b) => (b.salary > a.salary ? b : a));
      return high.salary
        ? "Highest listed pay · " + description(high)
        : "None of these results list pay.";
    }
    return j.role + " · " + pay(j);
  }
  if (intent === "help")
    return j.years < 0
      ? "Choose Apply externally, then finish on the employer site."
      : "Say Apply for job " +
          (index + 1) +
          ", review your profile and explicitly confirm to send.";
  return description(j);
}
export function coachDraft(p: Profile) {
  const raw = p.experience;
  const draft = polish(
    raw
      .replace(
        /(^|[.!?]\s+)i (was responsible for|am responsible for) /gi,
        "$1Responsible for ",
      )
      .replace(
        /(^|[.!?]\s+)i (managed|helped|worked|delivered|handled|trained|served|built|maintained|developed|supported|led|created|organized|assisted|processed|coordinated|designed|improved)\b/gi,
        (_, a, b) => a + b[0].toUpperCase() + b.slice(1),
      ),
  );
  const context = tokens(p.role + " " + p.skills);
  const ranked = raw
    .split(/[.!?।]\s+/)
    .map((line) => ({
      line,
      score: tokens(line).filter((w) => context.includes(w)).length,
    }))
    .sort((a, b) => b.score - a.score);
  const focus = ranked[0];
  const tip = /first job|fresher/i.test(raw)
    ? "Include a relevant project or volunteer task if you have one."
    : focus.score
      ? "For “" + focus.line.slice(0, 80) + "”, what outcome can you verify?"
      : "Which task shows your " +
        (p.skills.split(",")[0] || p.role || "preferred role") +
        " experience? Add a concrete example if accurate.";
  return { draft, tip };
}
