import test from "node:test";
import assert from "node:assert/strict";
import { followUp, transcript } from "../src/app/screen.ts";

test("follow-ups change with the answer and language", () => {
  const ask = (i, text, hi = false) => followUp("Delivery Executive", i, text, hi);
  assert.match(ask(0, "My first job"), /outside work/);
  assert.match(ask(0, "मेरी पहली नौकरी", true), /seekha/);
  assert.match(ask(1, "I have a bike"), /licence/);
  assert.match(ask(1, "I have a licence"), /vehicle/);
  assert.equal(ask(1, "Bike but no licence"), "");
  assert.match(ask(2, "Serving notice"), /notice period/);
  assert.equal(ask(2, "कल", true), "");
  assert.match(followUp("Cashier", 1, "I would listen", false), /customer/);
  assert.equal(ask(0, "I delivered food for two years in Hyderabad"), "");
  const rows = transcript({role:"Driver", city:"Pune", hi:false},
    ["First job","Bike and licence","Tomorrow"], ["I learned navigation","stale","stale"]);
  assert.deepEqual(rows.map(r => r.answer), ["First job","I learned navigation","Bike and licence","Tomorrow"]);
});

test("shared interview and private reports", {skip: !process.env.SWAR_TEST_URL}, async () => {
  let cookie = "";
  async function post(body, status = 200, origin = new URL(process.env.SWAR_TEST_URL).origin) {
    const r = await fetch(process.env.SWAR_TEST_URL + "/api/screen", {
      method: "POST", headers: {Origin:origin,Cookie:cookie,"Content-Type":"application/json"}, body: JSON.stringify(body)
    });
    assert.equal(r.status,status,body.action);
    if(r.headers.has("set-cookie")) cookie=r.headers.get("set-cookie").split(";")[0];
    return r.json();
  }
  const job = {role:"Delivery Executive", city:"Pune", hi:false};
  const user = { username: "demo"+crypto.randomUUID().slice(0,12), password: crypto.randomUUID() };
  await post({action:"create",...job},403,"https://example.invalid");
  await post({action:"create",...job},401);
  await post({action:"register",...user});
  const owner = cookie;
  const {id} = await post({...job,action:"create"});
  assert.match(id,/^[a-f0-9]{48}$/);
  cookie="";
  assert.deepEqual(await post({action:"open",id}),{job});
  await post({action:"open",id:"invalid"},404);
  const review = {action:"review",id};
  await post(review,401);
  cookie=owner;
  assert.deepEqual((await post(review)).reports,[]);
  cookie="";
  const submit = {action:"submit",id,name:"Test A",hi:false,attempt:"a".repeat(32),
    answers:["First job","Bike","Serving notice"],extras:["Map reading","No licence","Friday"]};
  await post({...submit,answers:[]},400);
  const {entries} = await post(submit);
  assert.equal(entries.length,6);
  await post(submit);
  await post({...submit,name:"Changed"},409);
  await post({...submit,name:"Test B",attempt:"b".repeat(32),hi:true,extras:["","",""]});
  await post({action:"register",username:user.username+"b",password:crypto.randomUUID()});
  await post(review,404);
  await post({action:"close",id},404);
  assert.deepEqual((await post({action:"list"})).jobs,[]);
  cookie=owner;
  await post({action:"logout"});
  cookie=owner;
  await post(review,401);
  cookie="";
  await post({action:"login",...user,password:crypto.randomUUID()},401);
  await post({action:"login",...user});
  assert.equal((await post({action:"list"})).jobs[0].id,id);
  const {reports} = await post(review);
  assert.equal(reports.length,2);
  assert.deepEqual(reports.find(r=>r.name==="Test A").entries,entries);
  assert.equal(reports.find(r=>r.name==="Test B").entries.length,3);
  assert.deepEqual(await post({action:"open",id}),{job});
  await post({action:"close",id});
  await post({action:"open",id},404);
  await post(submit,404);
  assert.equal((await post(review)).reports.length,2);
  await post({action:"logout"});
});
