// Remembers one thing (an object, pictures may be in it as Blob) in this browser. Put your own name in for "goldseam".
const open = () => new Promise((done, fail) => { const r = indexedDB.open("goldseam", 1); r.onupgradeneeded = () => r.result.createObjectStore("plans"); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
async function ask(mode, does) { const db = await open(); try { return await new Promise((done, fail) => { const t = db.transaction("plans", mode), r = does(t.objectStore("plans")); t.oncomplete = () => done(r?.result); t.onerror = t.onabort = () => fail(t.error); }); } finally { db.close(); } }
// Safari does not store pictures (Blob) in every mode, plain bytes always work.
const flat = async (thing) => Object.fromEntries(await Promise.all(Object.entries(thing).map(async ([k, v]) => [k, v instanceof Blob ? { bytes: await v.arrayBuffer(), type: v.type } : v])));
const full = (thing) => thing && Object.fromEntries(Object.entries(thing).map(([k, v]) => [k, v?.bytes instanceof ArrayBuffer ? new Blob([v.bytes], { type: v.type }) : v]));
export const keep = async (plan) => { const thing = await flat(plan); return ask("readwrite", (s) => s.put(thing, "last")).catch(() => null); };
export const kept = () => ask("readonly", (s) => s.get("last")).then(full).catch(() => null);
export const forget = () => ask("readwrite", (s) => s.delete("last")).catch(() => null);
