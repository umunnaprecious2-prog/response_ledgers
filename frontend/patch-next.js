const fs = require("fs");
const path = require("path");

// ─── Patch 1: normalizePathOnWindows null check ───────────────────────────────
// Fixes: TypeError: Cannot read properties of undefined (reading 'replace')
// in Next.js 16.1.6 on Windows with Node.js 24
(function patchNormalizePathOnWindows() {
  const filePath = "node_modules/next/dist/build/swc/index.js";
  let content = fs.readFileSync(filePath, "utf8");

  const marker = "const normalizePathOnWindows";
  const idx = content.indexOf(marker);
  if (idx === -1) {
    console.log("Patch 1: Could not find normalizePathOnWindows function");
    return;
  }

  const lineEnd = content.indexOf("\n", idx);
  const currentLine = content.substring(idx, lineEnd);
  console.log("CURRENT:", currentLine);

  const replacement =
    "const normalizePathOnWindows = (p)=>p == null ? p : _path.default.sep === " +
    "'" +
    "\\\\" +
    "'" +
    " ? p.replace(/\\\\/g, '/') : p;";

  console.log("REPLACEMENT:", replacement);

  content = content.substring(0, idx) + replacement + content.substring(lineEnd);
  fs.writeFileSync(filePath, content);

  const verify = fs.readFileSync(filePath, "utf8");
  const vi = verify.indexOf(marker);
  const ve = verify.indexOf("\n", vi);
  console.log("WRITTEN:", verify.substring(vi, ve));
  console.log("Patch 1: DONE");
})();

// ─── Patch 2: SWC loader bypass for app-next-dev.js ──────────────────────────
// Fixes: "data did not match any variant of untagged enum Config at line 1 column 2375"
// Next.js 16.1.6 + Node.js 24: SWC binary config format incompatible with this file.
// Add an early return in loaderTransform for app-next-dev.js so it passes source through.
(function patchSwcLoaderBypass() {
  const loaderPath = "node_modules/next/dist/build/webpack/loaders/next-swc-loader.js";
  let content = fs.readFileSync(loaderPath, "utf8");

  const BYPASS_MARKER = "/* PATCHED: app-next-dev bypass */";
  if (content.includes(BYPASS_MARKER)) {
    console.log("Patch 2: already applied, skipping");
    return;
  }

  // Insert bypass at the top of loaderTransform, right after the .d.ts check
  const OLD = "if (filename.endsWith('.d.ts')) {\n        return [\n            source,\n            inputSourceMap\n        ];\n    }";
  const NEW =
    "if (filename.endsWith('.d.ts')) {\n        return [\n            source,\n            inputSourceMap\n        ];\n    }" +
    "\n    " + BYPASS_MARKER +
    "\n    const _fn = filename ? filename.replace(/\\\\/g, '/') : '';" +
    "\n    if (_fn.includes('/node_modules/next/dist/')) {" +
    "\n        if (source === undefined) return undefined;" +
    "\n        return [source, inputSourceMap];" +
    "\n    }";

  if (!content.includes(OLD)) {
    console.log("Patch 2: WARNING - .d.ts pattern not found, trying alternate insertion");

    // Alternate: insert at the very start of loaderTransform body
    const ALT_OLD = "async function loaderTransform(source, inputSourceMap) {";
    const ALT_NEW =
      "async function loaderTransform(source, inputSourceMap) {\n" +
      "    " + BYPASS_MARKER + "\n" +
      "    const _f = this.resourcePath ? this.resourcePath.replace(/\\\\/g, '/') : '';\n" +
      "    if (_f.includes('/node_modules/next/dist/')) {\n" +
      "        if (source === undefined) return undefined;\n" +
      "        return [source, inputSourceMap];\n" +
      "    }";

    if (content.includes(ALT_OLD)) {
      content = content.replace(ALT_OLD, ALT_NEW);
      fs.writeFileSync(loaderPath, content);
      console.log("Patch 2: DONE (alternate insertion)");
    } else {
      console.log("Patch 2: FAILED - could not find insertion point");
    }
    return;
  }

  content = content.replace(OLD, NEW);
  fs.writeFileSync(loaderPath, content);
  console.log("Patch 2: DONE");
})();

// ─── Patch 3: strip Next.js-only SWC fields ──────────────────────────────────
// Fixes: "data did not match any variant of untagged enum Config" AND
//        "unknown field 'useCacheEnabled'"
// Root cause: @next/swc-win32-x64-msvc for Node.js 24 (ABI 137) does not
// accept Next.js-specific extension fields in programmaticOptions.
// Strip ALL Next.js-only fields before calling the binary.
(function patchSwcConfigSanitize() {
  const loaderPath = "node_modules/next/dist/build/webpack/loaders/next-swc-loader.js";
  let content = fs.readFileSync(loaderPath, "utf8");

  const PATCH3_MARKER = "/* PATCHED: Node.js 24 + Next.js 16.1.6 Windows: SWC binary ABI mismatch.";
  if (content.includes(PATCH3_MARKER)) {
    console.log("Patch 3: already applied, skipping");
    return;
  }

  const OLD3 = "return (0, _swc.transform)(source, programmaticOptions).then((output)=>{";
  const NEW3 =
    PATCH3_MARKER + "\n" +
    "       The ABI 137 binary rejects 'useCacheEnabled' and 'cacheHandlers'.\n" +
    "       Delete only those two — all other Next.js fields must stay. */\n" +
    "    delete programmaticOptions['useCacheEnabled'];\n" +
    "    delete programmaticOptions['cacheHandlers'];\n" +
    "    return (0, _swc.transform)(source, programmaticOptions).then((output)=>{";

  if (!content.includes(OLD3)) {
    console.log("Patch 3: WARNING - pattern not found, skipping");
    return;
  }

  content = content.replace(OLD3, NEW3);
  fs.writeFileSync(loaderPath, content);
  console.log("Patch 3: DONE");
})();
