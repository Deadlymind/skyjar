// Packs a small thing into the part of a link behind the #, which browsers never send to a server.
const bytes = async (stream) => new Uint8Array(await new Response(stream).arrayBuffer());
export async function pack(thing) {
  const raw = await bytes(new Blob([JSON.stringify(thing)]).stream().pipeThrough(new CompressionStream("deflate-raw")));
  let text = "";
  for (let i = 0; i < raw.length; i += 4096) text += String.fromCharCode(...raw.subarray(i, i + 4096));
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
// Whatever somebody writes into a link may be nonsense or far too big: the answer is null then. Check the content too.
export async function unpack(text, most = 200000) {
  try {
    const raw = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
    const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), parts = [];
    for (let size = 0; ; ) { const { done, value } = await reader.read(); if (done) break; if ((size += value.length) > most) return null; parts.push(value); }
    return JSON.parse(await new Blob(parts).text());
  } catch { return null; }
}
