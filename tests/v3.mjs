import assert from "node:assert/strict";
import test from "node:test";
import {
  discuss,
  coachDraft,
  blank,
  refine,
  fit,
  matches,
  polish,
} from "../src/app/speech.ts";
import { mapRow } from "../src/app/sources.ts";
import { empty } from "../src/app/market.ts";
const board = ["groww", "Groww", "job-boards.eu.greenhouse.io"];
const row = {
  id: 42,
  title: "Python Engineer",
  location: { name: "Bengaluru, India - Remote" },
  absolute_url: "https://job-boards.eu.greenhouse.io/groww/jobs/42",
};
const listing = mapRow(row, board);
test("India feed rejects foreign locations and misleading links", () => {
  assert.equal(listing.id, "ext:groww:42");
  assert.equal(
    mapRow({ ...row, location: { name: "London" } }, board),
    undefined,
  );
  assert.equal(
    mapRow(
      {
        ...row,
        absolute_url: "https://job-boards.eu.greenhouse.io.example.com/",
      },
      board,
    ),
    undefined,
  );
});
test("Follow-ups retain location and keywords, enforce known pay and years", () => {
  const f = refine("only remote", refine("Python jobs in Bangalore", blank));
  assert.deepEqual(f, {
    ...blank,
    q: "python",
    remote: true,
    city: "bengaluru",
  });
  assert.ok(matches(listing.job, f));
  assert.equal(refine("instead in Pune", f).city, "pune");
  assert.equal(refine("above 5 LPA", f).salary, "41667");
  for (const s of ["above 5 LPA", "2 years", "day shift"])
    assert.ok(!matches(listing.job, refine(s, f)));
  assert.deepEqual(refine("start over", f), blank);
});
test("Match reasons reflect preferences and formatting preserves facts", () => {
  const p = {
    ...empty,
    locations: "Bangalore",
    skills: "Python, SQL",
    role: "Engineer",
  };
  assert.ok(fit(listing.job, p).score > fit(listing.job, empty).score);
  assert.equal(fit(listing.job, p).reasons.length, 3);
  assert.equal(polish(" staffed  3 stores "), "Staffed 3 stores.");
});
const origin = process.env.SWAR_TEST_URL;
test(
  "Employer feed, coach permissions, search and private bookmarks",
  { skip: !origin },
  async () => {
    const feed = await (await fetch(origin + "/api/external")).json();
    console.log(
      "external jobs",
      feed.jobs.length,
      "boards failed",
      feed.failed,
    );
    assert.ok(feed.jobs.length > 0);
    const { id, external } = feed.jobs[0];
    assert.ok(external.url.startsWith("https://"));
    let cookie = "";
    async function post(action, args = {}, status = 200) {
      const res = await fetch(origin + "/api/screen", {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify({ action, ...args }),
      });
      assert.equal(res.status, status, action);
      if (res.headers.has("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      return res.json();
    }
    const resume = {
      task: "resume",
      consent: true,
      experience: "I worked at a shop and helped customers with orders.",
      skills: "Customer support",
      target: "Sales",
    };
    await post("coach", { ...resume, consent: false }, 400);
    await post("coach", resume, 401);
    const chat = await post("coach", {
      task: "chat",
      consent: true,
      history: ["driver jobs in Pune"],
      filters: { ...blank, q: "driver", city: "Pune" },
      text: "only night shifts",
    });
    console.log("Search", chat);
    if (chat.mode === "ai") {
      assert.equal(chat.filters.shift, "Night");
      assert.equal(chat.filters.city.toLowerCase(), "pune");
    } else assert.equal(chat.mode, "local");
    await post("register", {
      kind: "candidate",
      username: "qa-" + crypto.randomUUID().slice(0, 12),
      password: crypto.randomUUID(),
    });
    const draft = await post("coach", resume);
    console.log("Résumé", draft);
    if (draft.mode === "ai") assert.ok(draft.draft?.length);
    else assert.equal(draft.mode, "local");
    await post("bookmark", { id, save: true });
    assert.ok((await post("market")).saved.includes(id));
    await post("bookmark", { id, save: false });
    assert.ok(!(await post("market")).saved.includes(id));
    cookie = "";
    assert.equal((await post("market")).saved, undefined);
  },
);

test("On-device job questions refer to the right results and resume edits preserve evidence", () => {
  const jobs = [listing.job, { ...listing.job, role: "Driver", salary: 21000 }];
  assert.match(discuss("compare these jobs", jobs, empty), /Driver/);
  assert.match(
    discuss("tell me more about the second job", jobs, empty),
    /Driver/,
  );
  assert.match(discuss("which pays most", jobs, empty), /21,000/);
  assert.match(
    discuss("why this job", jobs, { ...empty, role: "Engineer" }),
    /engineer/,
  );
  assert.equal(discuss("show delivery jobs in Pune", jobs, empty), "");
  const p = {
    ...empty,
    experience: "I helped customers. I managed 2 stores.",
    skills: "stores",
  };
  assert.equal(coachDraft(p).draft, "Helped customers. Managed 2 stores.");
  assert.match(coachDraft(p).tip, /2 stores/);
});
