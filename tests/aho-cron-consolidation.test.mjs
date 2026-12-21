import assert from "node:assert/strict";
const marks=[]; const slots=new Map();
const env={DB:{prepare(){return{bind(key,slot){return{async run(){if((slots.get(key)??-1)>=Number(slot))return{meta:{changes:0}};slots.set(key,Number(slot));return{meta:{changes:1}};}}}}}}};
async function tick(){marks.push("tick")} async function maintenance(){marks.push("maintenance")}
const worker={async scheduled(controller, env, ctx) {
    const cron = controller.cron || "";
    const time = Number(controller.scheduledTime);
    if (!Number.isFinite(time) || time <= 0) return;
    const at = new Date(time);
    const minute = at.getUTCMinutes(), hour = at.getUTCHours();
    const combined = cron === "0,17,30 * * * *";
    const maintenanceDue = (combined || cron === "17 3 * * *") && hour === 3 && minute === 17;
    const tickDue = (combined && (minute === 0 || minute === 30)) || (cron === "*/15 * * * *" && minute % 15 === 0);
    if (!maintenanceDue && !tickDue) return;
    const key = maintenanceDue ? "aho_cron_maintenance_slot_v1" : "aho_cron_tick_slot_v1";
    const slot = String(Math.floor(time / 60000));
    ctx.waitUntil((async () => {
      const claim = await env.DB.prepare("INSERT INTO la_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP WHERE CAST(la_settings.value AS INTEGER)<CAST(excluded.value AS INTEGER)").bind(key,slot).run();
      if (Number(claim.meta?.changes || 0) !== 1) return;
      if (maintenanceDue) await maintenance(env);
      else await tick(env,120000);
    })());
  }};
async function run(cron,date){const ps=[];await worker.scheduled({cron,scheduledTime:Date.parse(date)},env,{waitUntil(p){ps.push(p)}});await Promise.all(ps);}
await run("*/15 * * * *","2026-12-22T03:00:00Z");
await run("0,17,30 * * * *","2026-12-22T03:00:00Z");assert.deepEqual(marks,["tick"]);
await run("0,17,30 * * * *","2026-12-22T03:17:00Z");
await run("17 3 * * *","2026-12-22T03:17:00Z");assert.deepEqual(marks,["tick","maintenance"]);
await run("0,17,30 * * * *","2026-12-22T04:17:00Z");assert.equal(marks.length,2);
await run("0,17,30 * * * *","2026-12-22T04:30:00Z");assert.equal(marks.at(-1),"tick");
await run("unexpected","2026-12-22T05:00:00Z");assert.equal(marks.length,3);
await run("0,17,30 * * * *","invalid");assert.equal(marks.length,3);
console.log("6/6 assertions PASS (mock scheduler; not Worker E2E)");
