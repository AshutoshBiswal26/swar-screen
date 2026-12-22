import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { languages, transcript, type Job, type Report } from "../../screen";
import { query } from "../../database";

const derive = promisify(scrypt);
const token = () => randomBytes(24).toString("hex");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const valid = (s: unknown, limit = 80): s is string =>
  typeof s === "string" && !!s.trim() && s.length <= limit;
const fail = (status = 400) => NextResponse.json({error: status}, {status});
const ok = (data: unknown) => NextResponse.json(data, {headers: {"Cache-Control":"no-store"}});
const cookie = "swar_session";

async function limited(bucket: string, max: number) {
  const [row] = await query(`INSERT INTO swar_limits VALUES($1,1,now()+interval '10 minutes')
    ON CONFLICT(bucket) DO UPDATE SET hits = CASE WHEN swar_limits.expires<now() THEN 1 ELSE swar_limits.hits+1 END,
    expires = CASE WHEN swar_limits.expires<now() THEN now()+interval '10 minutes' ELSE swar_limits.expires END RETURNING hits`,[hash(bucket)]);
  return Number(row.hits)>max;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const protocol = process.env.VERCEL ? "https:" : req.nextUrl.protocol;
  if (origin && origin !== protocol + "//" + req.headers.get("host")) return fail(403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  const raw = await req.text();
  if (raw.length>15000) return fail(413);
  let b;
  try { b = JSON.parse(raw); } catch { return fail(); }
  if (!b || typeof b !== "object") return fail();
  const session = hash(req.cookies.get(cookie)?.value || "");
  const ip = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for") || "local";
  try {
    if (b.action === "logout") {
      await query("DELETE FROM swar_sessions WHERE digest=$1",[session]);
      const response = ok({});
      response.cookies.delete(cookie);
      return response;
    }
    if (b.action === "login" || b.action === "register") {
      if (!valid(b.username,40) || !/^[a-z0-9_.-]{3,40}$/i.test(b.username) || !valid(b.password,128) || b.password.length<12) return fail();
      const username = b.username.toLowerCase();
      if (await limited("auth:"+ip,40) || await limited("user:"+username,15)) return fail(429);
      const register = b.action === "register";
      const [row] = register ? [] : await query("SELECT salt,digest FROM swar_users WHERE username=$1",[username]);
      const salt = String(row?.salt || token());
      const digest = await derive(b.password,salt,64) as Buffer;
      if (register) {
        const created = await query("INSERT INTO swar_users VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING username",[username,salt,digest.toString("hex")]);
        if (!created.length) return fail(409);
      } else if (!row || !timingSafeEqual(digest,Buffer.from(String(row.digest),"hex"))) return fail(401);
      const key = token();
      await query("DELETE FROM swar_sessions WHERE expires < now() OR digest=$1",[session]);
      await query("INSERT INTO swar_sessions VALUES($1,$2,now()+interval '7 days')",[hash(key),username]);
      const response = ok({username});
      response.cookies.set(cookie,key,{httpOnly:true,secure:!!process.env.VERCEL || req.nextUrl.protocol==="https:",sameSite:"lax",path:"/",maxAge:604800});
      return response;
    }
    if (["list","create","review","close"].includes(b.action)) {
      const [account] = await query("SELECT owner FROM swar_sessions WHERE digest=$1 AND expires>now()",[session]);
      if (!account) return fail(401);
      const owner = account.owner;
      if (b.action === "list") return ok({username:owner,jobs:await query("SELECT id,job,active FROM swar_jobs WHERE owner=$1 ORDER BY created DESC",[owner])});
      if (b.action === "create") {
        if (!valid(b.role) || !valid(b.city) || typeof b.hi !== "boolean") return fail();
        if (await limited("create:"+owner,50)) return fail(429);
        const id = token();
        const job: Job = { role:b.role.trim(), city:b.city.trim(), hi:b.hi };
        await query("INSERT INTO swar_jobs(id,owner,job) VALUES($1,$2,$3)",[id,owner,JSON.stringify(job)]);
        return ok({id});
      }
      if (!valid(b.id)) return fail();
      const [record] = await query(b.action==="close"
        ? "UPDATE swar_jobs SET active=false WHERE id=$1 AND owner=$2 RETURNING job,active"
        : "SELECT job,active FROM swar_jobs WHERE id=$1 AND owner=$2",[b.id,owner]);
      if (!record) return fail(404);
      const rows = await query("SELECT report FROM swar_reports WHERE job_id=$1 ORDER BY created DESC",[b.id]);
      return ok({...record,username:owner,reports:rows.map(r=>r.report)});
    }
    if (!valid(b.id) || !/^[a-f0-9]{48}$/.test(b.id)) return fail(404);
    const [record] = await query("SELECT job FROM swar_jobs WHERE id=$1 AND active",[b.id]);
    if (!record) return fail(404);
    const job = record.job as Job;
    if (b.action === "open") return ok({job});
    if (b.action !== "submit" || !valid(b.name) || typeof b.hi !== "boolean" ||
        !valid(b.attempt) || !/^[a-f0-9]{32}$/.test(b.attempt) ||
        !Array.isArray(b.answers) || b.answers.length !== 3 || !b.answers.every((a: unknown) => valid(a, 1500)) ||
        !Array.isArray(b.extras) || b.extras.length !== 3 ||
        !b.extras.every((a: unknown) => typeof a === "string" && a.length <= 1500)) return fail();
    const entries = transcript({ ...job, hi: b.hi }, b.answers, b.extras);
    const report: Report = { name: b.name.trim(), entries, language: languages[b.hi ? 0 : 1], time: new Date().toISOString() };
    if (await limited("submit:"+ip,100)) return fail(429);
    const inserted = await query(`INSERT INTO swar_reports(job_id,attempt,report)
      SELECT id,$2,$3::jsonb FROM swar_jobs WHERE id=$1 AND active
      ON CONFLICT DO NOTHING RETURNING attempt`,[b.id,b.attempt,JSON.stringify(report)]);
    if (!inserted.length) {
      const match = await query(`SELECT 1 FROM swar_reports WHERE job_id=$1 AND attempt=$2
        AND report - 'time' = $3::jsonb - 'time'`,[b.id,b.attempt,JSON.stringify(report)]);
      if (!match.length) return fail(409);
    }
    return ok({ entries });
  } catch (err) {
    console.error("SwarScreen database error", (err as NodeJS.ErrnoException).code || "unavailable");
    return fail(503);
  }
}
