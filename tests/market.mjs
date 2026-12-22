import assert from "node:assert/strict";
import test from "node:test";
import { command, matches, parseSearch } from "../src/app/speech.ts";
import { empty } from "../src/app/market.ts";

const post = {
  published: true,
  role: "Delivery Executive",
  city: "Hyderabad",
  company: "SwarScreen demo",
  salary: 25000,
  shift: "Day",
  years: 0,
  description: "Local delivery",
  hi: false,
};
test("Voice intent, filters and explicit confirmation", () => {
  for (const sentence of [
    "Show me delivery jobs in Hyderabad above 20,000",
    "delivery jobs in Hyderabad above twenty five thousand",
    "हैदराबाद में डिलीवरी जॉब",
    "मुझे हैदराबाद में डिलीवरी की नौकरी चाहिए",
    "Hyderabad mein delivery job chahiye",
    "day shift delivery jobs for freshers",
  ]) {
    assert.ok(matches(post, parseSearch(sentence)), sentence);
  }
  for (const s of ["night shift", "driver in Mumbai", "delivery above 30k"])
    assert.ok(!matches(post, parseSearch(s)));
  assert.deepEqual(command("Apply for job one."), { type: "apply", index: 0 });
  assert.deepEqual(command("पहली जॉब अप्लाई करो"), { type: "apply", index: 0 });
  assert.equal(command("save job two").index, 1);
  assert.equal(command("read job 3").index, 2);
  assert.equal(command("Confirm application!").type, "confirm");
  assert.equal(command("आवेदन भेजो").type, "confirm");
  assert.equal(command("cancel").type, "cancel");
  for (const text of [
    "yes",
    "apply",
    "don't confirm application",
    "cancel application",
    "",
  ])
    assert.notEqual(command(text).type, "confirm");
});

const origin = process.env.SWAR_TEST_URL;
function client() {
  let cookie = "";
  return async (action, args = {}, status = 200) => {
    const r = await fetch(origin + "/api/screen", {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({ action, ...args }),
    });
    assert.equal(r.status, status, action);
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return r.json();
  };
}
test(
  "Publish → discover → save → apply → screen → recruiter review → tracking → close",
  { skip: !origin },
  async () => {
    const recruiter = client(),
      other = client(),
      candidate = client(),
      guest = client();
    const idFor = () => ({
      username: "qa-" + crypto.randomUUID().slice(0, 12),
      password: crypto.randomUUID(),
    });
    const c = { kind: "candidate", ...idFor() },
      r = idFor();
    await recruiter("register", r);
    await other("register", idFor());
    await candidate("register", c);
    await candidate("create", post, 401);
    await recruiter("profile", { profile: empty }, 401);
    const privateJob = await recruiter("create", {
      role: "Secret role",
      city: "Test",
      hi: false,
    });
    assert.ok(
      !(await guest("market")).jobs.some((j) => j.id === privateJob.id),
    );
    await recruiter("create", { ...post, company: " " }, 400);
    const job = origin.startsWith("https:")
      ? {
          ...post,
          company: "SwarScreen QA • Do not apply",
          role: "Automated test only · no vacancy",
          description: "Internal deployment check. Not a real job.",
        }
      : post;
    const { id } = await recruiter("create", job);
    let closed = false;
    try {
      const listing = (await guest("market")).jobs.find((j) => j.id === id);
      assert.deepEqual(listing.job, job);
      assert.equal(listing.owner, undefined);
      const profile = {
        ...empty,
        name: "QA candidate",
        contact: "demo@example.invalid",
        city: "Pune",
        experience: "First job",
        skills: "Map reading",
        role: "Delivery",
      };
      await candidate("profile", { profile });
      await candidate("bookmark", { id, save: true });
      assert.deepEqual((await candidate("market")).saved, [id]);
      await candidate("bookmark", { id, save: false });
      await guest("apply", { id, profile, confirmed: true }, 401);
      await candidate("apply", { id, profile }, 400);
      await candidate(
        "apply",
        { id, profile: { ...profile, name: "changed" }, confirmed: true },
        409,
      );
      await candidate(
        "apply",
        { id: privateJob.id, profile, confirmed: true },
        409,
      );
      const { ref } = await candidate("apply", {
        id,
        profile,
        confirmed: true,
      });
      await candidate("apply", { id, profile, confirmed: true }, 409);
      await candidate("profile", {
        profile: { ...profile, name: "Edited after submission" },
      });
      assert.equal((await candidate("screening", { id })).name, profile.name);
      const answer = {
        id,
        linked: true,
        name: profile.name,
        hi: false,
        attempt: "b".repeat(32),
        answers: ["First job", "Map reading", "Tomorrow"],
        extras: ["Navigation", "", ""],
      };
      await guest("submit", answer, 401);
      await candidate("submit", answer);
      await candidate("submit", answer, 409);
      await other("review", { id }, 404);
      await other("stage", { ref, stage: "Under review" }, 404);
      await candidate("stage", { ref, stage: "Under review" }, 401);
      await recruiter("logout");
      await recruiter("login", r);
      const { applicants } = await recruiter("review", { id });
      assert.equal(applicants.length, 1);
      assert.deepEqual(applicants[0].profile, profile);
      assert.equal(applicants[0].screening.entries[1].answer, "Navigation");
      await recruiter("stage", { ref, stage: "Under review" });
      await candidate("logout");
      await candidate("login", c);
      const state = await candidate("market");
      assert.equal(state.applications[0].stage, "Under review");
      assert.equal(state.applications[0].screened, true);
      assert.deepEqual(state.saved, []);
      await recruiter("close", { id });
      closed = true;
      assert.ok(!(await guest("market")).jobs.some((j) => j.id === id));
      assert.equal((await candidate("market")).applications[0].active, false);
    } finally {
      if (!closed) await recruiter("close", { id });
      await recruiter("close", privateJob);
      for (const call of [candidate, recruiter, other]) await call("logout");
    }
  },
);
