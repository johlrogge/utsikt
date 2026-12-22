// Serves the built site in site/dist, read-only, on 127.0.0.1, port 5850 or the one
// given with `--port N`. The files are flat, so a name with a slash, or of a type not
// listed here, is not found.

const dist = "site/dist";
const port = portOf(Deno.args);
const types: ReadonlyMap<string, string> = new Map([
  ["html", "text/html; charset=utf-8"],
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
]);
const notFound = () => new Response("Not found\n", { status: 404 });

Deno.serve({
  hostname: "127.0.0.1",
  port,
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

function portOf(args: readonly string[]): number {
  const at = args.indexOf("--port");
  if (at < 0) return 5850;
  const port = Number(args[at + 1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `--port needs a number from 1 to 65535, not ${args[at + 1]}`,
    );
  }
  return port;
}
