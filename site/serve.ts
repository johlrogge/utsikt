// Serves the built site in site/dist, read-only, on 127.0.0.1:5840. The files are flat,
// so a name with a slash, or of a type not listed here, is not found.

const dist = "site/dist";
const types: ReadonlyMap<string, string> = new Map([
  ["html", "text/html; charset=utf-8"],
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
]);
const notFound = () => new Response("Not found\n", { status: 404 });

Deno.serve({
  hostname: "127.0.0.1",
  port: 5840,
  onListen: ({ hostname, port }) => console.log(`http://${hostname}:${port}/`),
}, async (request) => {
  const path = new URL(request.url).pathname;
  const name = path === "/" ? "index.html" : path.slice(1);
  const type = types.get(name.match(/^[\w-]+\.(\w+)$/)?.[1] ?? "");
  if (type === undefined) return notFound();
  try {
    const body = await Deno.readFile(`${dist}/${name}`);
    return new Response(body, { headers: { "content-type": type } });
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return notFound();
    throw error;
  }
});
