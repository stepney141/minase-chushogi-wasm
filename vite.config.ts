import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const site = new URL("./site/", import.meta.url);

export default defineConfig({
  root: fileURLToPath(site),
  base: "/minase-chushogi-wasm/",
  build: {
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL("index.html", site)),
        probe: fileURLToPath(new URL("probe/index.html", site)),
      },
    },
  },
});
