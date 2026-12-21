import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const framework = process.argv[2];
const variant = process.argv[3];
const files = {
  solid: [
    "scenarios/error-paths/solid/memory.bench.ts",
    "scenarios/request-churn/solid/memory.bench.ts",
  ],
  react: [
    "react/speed.nested-matches-16.bench.ts",
    "react/speed.nested-outlets-16.bench.ts",
    "scenarios/streaming/react/speed.split-close.bench.ts",
  ],
  vue: ["scenarios/link-churn/vue/speed.bench.ts"],
}[framework];
const targets = framework === "react" ? ["bench.ts"] : files;
const sources = targets.map((file) => [file, readFileSync(file, "utf8")]);
for (let i = 1; i <= 6; i++) {
  const profiles =
    framework === "solid"
      ? ["stock", "fresh"]
      : variant === "lower"
        ? ["stock"]
        : ["stock", "turns", "fresh"];
  if (i % 2 === 0) {
    profiles.reverse();
  }
  for (const profile of profiles) {
    const id = variant + "-" + profile + i;
    for (const [file, source] of sources) {
      let text = source.replace(/test\('([^']+)'/, "test('$1 " + id + "'");
      if (profile !== "stock") {
        const setup =
          profile === "fresh"
            ? "global.gc!()"
            : "await new Promise<void>(resolve => setImmediate(resolve))";
        if (framework === "solid") {
          text = text.replace(
            "memoryBenchHooks()",
            "memoryBenchHooks({ before: () => global.gc!() })",
          );
        } else if (framework === "react") {
          text = text.replace(
            "bench(label, hooks, fn)",
            "bench(label, { ...hooks, async beforeEach(mode) { " +
              setup +
              "; await hooks.beforeEach?.(mode) } }, fn)",
          );
        } else {
          text = text.replace(
            "benchLifecycle(scenario)",
            "benchLifecycle({ ...scenario, async before() { " +
              setup +
              "; await scenario.before() } })",
          );
        }
      }
      if (
        text === source ||
        (profile !== "stock" &&
          !text.includes(
            profile === "fresh" ? "global.gc!()" : "setImmediate(resolve)",
          ))
      ) {
        throw Error("missing case " + file);
      }
      writeFileSync(file, text);
    }
    console.log("repeat", id);
    execFileSync(
      "./node_modules/.bin/vitest",
      [
        "bench",
        "--run",
        "--mode",
        "benchmark",
        "--config",
        "./vitest." + framework + ".config.ts",
        "--no-file-parallelism",
        ...files,
      ],
      { stdio: "inherit" },
    );
  }
}
