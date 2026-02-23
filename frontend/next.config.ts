import type { NextConfig } from "next";
import type { RuleSetRule } from "webpack";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Acknowledge Turbopack (Next.js 16 default). The webpack config below is
  // kept only as a fallback for `next dev --webpack` on Windows + Node.js 24
  // where the SWC binary has an ABI mismatch (see patch-next.js).
  turbopack: {},
  webpack(config) {
    // Workaround: Next.js 16.1.6 + Node.js 24 SWC binary config format incompatibility on Windows.
    // app-next-dev.js triggers the SWC loader and causes "data did not match any variant of
    // untagged enum Config". Fix: find every rule that uses next-swc-loader and add an exclude
    // for that file so webpack treats it as pre-compiled CommonJS.
    const fileToExclude = /[/\\]app-next-dev\.js$/;

    function patchRules(rules: RuleSetRule[]) {
      for (const rule of rules) {
        if (!rule || typeof rule !== "object") continue;

        const r = rule as Record<string, unknown>;

        if (Array.isArray(r.oneOf)) patchRules(r.oneOf as RuleSetRule[]);
        if (Array.isArray(r.rules)) patchRules(r.rules as RuleSetRule[]);

        const rawUse = r.use;
        const uses: unknown[] = Array.isArray(rawUse)
          ? rawUse
          : rawUse
          ? [rawUse]
          : [];

        const hasSwc = uses.some(
          (u) =>
            u &&
            typeof u === "object" &&
            typeof (u as Record<string, unknown>).loader === "string" &&
            /next-swc-loader/.test(
              (u as Record<string, unknown>).loader as string
            )
        );

        if (hasSwc) {
          if (!r.exclude) {
            r.exclude = fileToExclude;
          } else if (Array.isArray(r.exclude)) {
            (r.exclude as unknown[]).push(fileToExclude);
          } else {
            r.exclude = [r.exclude, fileToExclude];
          }
        }
      }
    }

    if (config.module?.rules) {
      patchRules(config.module.rules as RuleSetRule[]);
    }

    return config;
  },
};

export default nextConfig;
