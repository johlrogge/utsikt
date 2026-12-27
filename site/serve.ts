// Serves the built site in site/dist, read-only, on 127.0.0.1, port 5850 or the one
// given with `--port N`. The files are flat, so a name with a slash, or of a type not
// listed here, is not found.

const dist = "site/dist";
/** The content type of each kind of file the build writes; any other is not found. */
export const types: ReadonlyMap<string, string> = new Map([
  ["html", "text/html; charset=utf-8"],
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
  ["png", "image/png"],
]);
const notFound = () => new Response("Not found\n", { status: 404 });

/** Answers a request with the file `read` gives for its name. */
export function handler(
  read: (name: string) => Promise<Uint8Array<ArrayBuffer>>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const name = path === "/" ? "index.html" : path.slice(1);
    const type = types.get(name.match(/^[\w-]+\.(\w+)$/)?.[1] ?? "");
    if (type === undefined) return notFound();
    try {
      const body = await read(name);
      return new Response(body, { headers: { "content-type": type } });
    } catch (error) {
      if (error instanceof Deno.errors.NotFound) return notFound();
      throw error;
    }
  };
}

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

if (import.meta.main) {
  Deno.serve({
    hostname: "127.0.0.1",
    port: portOf(Deno.args),
    onListen: ({ hostname, port }) =>
      console.log(`http://${hostname}:${port}/`),
  }, handler((name) => Deno.readFile(`${dist}/${name}`)));
}
