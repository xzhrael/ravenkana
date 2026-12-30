const scope = self.registration.scope;
const prefix = `ravenkana:${scope}:shell:`;
const shell = prefix + version;
const voices = `ravenkana:${scope}:voices`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(shell)
      .then((cache) =>
        cache.addAll(files.map((path) => new Request(new URL(path, scope), { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== shell) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

async function dialogueRange(response, range) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return response;
  const blob = await response.blob();
  const start = Number(match[1]);
  const end = Math.min(Number(match[2] || blob.size - 1), blob.size - 1);
  if (start > end)
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
  return new Response(blob.slice(start, end + 1, "audio/mpeg"), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${blob.size}`,
      "Content-Length": String(end - start + 1),
      "Content-Type": "audio/mpeg",
    },
  });
}

async function serve(request, path) {
  const cache = await caches.open(shell);
  const saved = await cache.match(new URL(path, scope));
  if (saved) {
    const range = request.headers.get("Range");
    return range && path.endsWith(".mp3") ? dialogueRange(saved, range) : saved;
  }
  if (path.startsWith("audio/") && path.endsWith(".mp3")) {
    const audio = await caches.open(voices);
    const range = request.headers.get("Range");
    const hit = await audio.match(request.url);
    if (hit) return range ? dialogueRange(hit, range) : hit;
    const response = await fetch(request.url);
    if (response.status === 200 && response.headers.get("Content-Type")?.startsWith("audio/")) {
      try {
        await audio.put(request.url, response.clone());
      } catch {
        /* Storage may be full. */
      }
    }
    return range && response.ok ? dialogueRange(response, range) : response;
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  let path = request.url.slice(scope.length).split("?")[0];
  if (!path || path.endsWith("/")) path += "index.html";
  event.respondWith(serve(request, path));
});
