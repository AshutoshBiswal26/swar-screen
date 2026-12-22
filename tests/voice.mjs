import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as model from "../src/app/market.ts";
import * as speech from "../src/app/speech.ts";

const nativeRequire = createRequire(import.meta.url);
function load(file, stubs) {
  const source = readFileSync(
    new URL("../src/app/" + file, import.meta.url),
    "utf8",
  );
  const js = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const result = {};
  new Function("exports", "require", "window", "SpeechSynthesisUtterance", js)(
    result,
    (k) => stubs[k] ?? nativeRequire(k),
    stubs.window,
    class {
      constructor(s) {
        this.text = s;
      }
    },
  );
  return result;
}
function renderHooks() {
  const values = [];
  let i = 0;
  return {
    reset() {
      i = 0;
    },
    useEffect() {},
    useRef(current) {
      return { current };
    },
    useState(v) {
      const key = i++;
      if (!(key in values)) values[key] = v;
      return [values[key], (s) => (values[key] = s)];
    },
  };
}
function find(node, predicate) {
  if (Array.isArray(node))
    return node.map((c) => find(c, predicate)).find(Boolean);
  if (!node?.props) return;
  if (predicate(node)) return node.props;
  return find(node.props.children, predicate);
}
test("Simulated phone speech flows through real mic and application components", async () => {
  const hooks = renderHooks(),
    calls = [],
    spoken = [];
  const devices = [];
  class Recognition {
    start() {
      devices.push(this);
    }
    stop() {}
    abort() {}
  }
  const window = {
    scrollTo() {},
    webkitSpeechRecognition: Recognition,
    speechSynthesis: {
      cancel() {},
      speak(u) {
        spoken.push(u.text);
      },
    },
  };
  const mic = load("Mic.tsx", { react: renderHooks(), window });
  const portal = load("Portal.tsx", {
    window,
    react: hooks,
    "./Mic": mic,
    "./market": model,
    "./speech": speech,
    "./Login": {},
    "./resume": {},
    "./client": {
      request: async (b) => {
        calls.push(b);
        return { ref: "ref" };
      },
    },
  });
  const job = {
    role: "Driver",
    city: "Pune",
    company: "Demo",
    salary: 23000,
    years: 0,
    description: "Driver",
    shift: "Day",
  };
  const initial = {
    username: "test",
    profile: {
      ...model.empty,
      name: "Demo",
      city: "Pune",
      contact: "demo@example.invalid",
      role: "Driver",
      experience: "First job",
      skills: "Maps",
    },
    jobs: [
      { id: "other", active: true, job: { ...job, city: "Delhi" } },
      { id: "target", job, active: true },
    ],
  };
  function render() {
    hooks.reset();
    return portal.Portal({ initial });
  }
  function speak(label, text) {
    const props = find(
      render(),
      (el) => el.type === mic.Mic && el.props.label === label,
    );
    assert.ok(props, label);
    const ui = mic.Mic(props);
    find(ui, (el) => el.type === "button").onClick();
    const recorder = devices.pop();
    assert.equal(recorder.lang, "en-IN");
    recorder.onresult({ results: [[{ transcript: text }]] });
    recorder.onend();
  }
  speak("Speak", "Show driver jobs in Pune");
  assert.match(spoken[0], /Pune/);
  assert.doesNotMatch(spoken[0], /Delhi/);
  speak("Speak", "Apply for job one");
  assert.equal(calls.length, 0);
  speak("Voice confirmation", "Don't confirm application");
  assert.equal(calls.length, 0);
  speak("Voice confirmation", "Cancel");
  assert.equal(calls.length, 0);
  speak("Speak", "Apply for job one");
  speak("Voice confirmation", "Confirm application");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].id, "target");
  assert.equal(calls[0].confirmed, true);
  await new Promise((r) => setImmediate(r));
  assert.ok(find(render(), (e) => e.props.href === "#screen/target"));
});
