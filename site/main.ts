// Opens the site's page in the browser.

import { frames } from "./frame.js";
import { open } from "./page.js";

open({
  root: document.getElementById("app")!,
  doc: document,
  frames: frames(),
  find: (id) => document.getElementById(id)!,
});
