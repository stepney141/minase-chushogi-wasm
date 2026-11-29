import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const site = new URL("./site/", import.meta.url);
const appRevision = process.env.GITHUB_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: new URL(".", import.meta.url),
  encoding: "utf8",
}).trim();
const cargo = readFileSync(new URL("./Cargo.toml", import.meta.url), "utf8");
const minaseRevision = /^minase = \{[^\n]*\brev = "([0-9a-f]{40})"/m.exec(cargo)?.[1];
if (minaseRevision === undefined) throw new Error("Cargo.toml does not pin a minase git revision");

export default defineConfig({
  root: fileURLToPath(site),
  base: "/minase-chushogi-wasm/",
  define: {
    __APP_REVISION__: JSON.stringify(appRevision),
    __MINASE_REVISION__: JSON.stringify(minaseRevision),
  },
  build: {
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL("index.html", site)),
        script: fileURLToPath(new URL("script/index.html", site)),
        deep: fileURLToPath(new URL("deep/index.html", site)),
        preview: fileURLToPath(new URL("preview/index.html", site)),
      },
    },
  },
});
