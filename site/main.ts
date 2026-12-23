// Opens the site's page in the browser.

import { open } from "./page.js";

open({
  root: document.getElementById("app")!,
  doc: document,
  schedule: (draw) => requestAnimationFrame(draw),
  find: (id) => document.getElementById(id)!,
});
