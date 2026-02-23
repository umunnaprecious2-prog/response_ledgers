import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const swc = require('./node_modules/next/dist/build/swc');
await swc.loadBindings();

const { getLoaderSWCOptions } = require('./node_modules/next/dist/build/swc/options');
const loadConfig = require('./node_modules/next/dist/server/config').default;
const getWebpackConfig = require('./node_modules/next/dist/build/webpack-config').default;

const nextConf = await loadConfig('development', __dirname);
const webpackConfig = await getWebpackConfig(__dirname, {
  buildId: 'dev', config: nextConf, dev: true, isServer: false, pagesDir: undefined,
  appDir: path.join(__dirname, 'src/app'), entrypoints: { app: {} },
  rewrites: { beforeFiles: [], afterFiles: [], fallback: [] }, isEdgeRuntime: false,
  jsConfig: {}, resolvedBaseUrl: undefined, supportedBrowsers: undefined,
  middlewareMatchers: undefined, noMangling: false,
});

let swcLoaderOptions = null;
function findSwcOptions(rules) {
  for (const rule of rules) {
    if (!rule || typeof rule !== 'object') continue;
    if (rule.oneOf) findSwcOptions(rule.oneOf);
    if (rule.rules) findSwcOptions(rule.rules);
    const uses = Array.isArray(rule.use) ? rule.use : rule.use ? [rule.use] : [];
    for (const u of uses) {
      if (u && typeof u === 'object' && typeof u.loader === 'string' && u.loader.includes('swc') && !swcLoaderOptions) {
        swcLoaderOptions = u.options;
      }
    }
  }
}
findSwcOptions(webpackConfig.module?.rules || []);

const userFilename = path.join(__dirname, 'src/app/layout.tsx');
const userSwcOptions = getLoaderSWCOptions({
  pagesDir: swcLoaderOptions.pagesDir, appDir: swcLoaderOptions.appDir, filename: userFilename,
  isServer: false, isPageFile: false, development: true, isCacheComponents: false,
  hasReactRefresh: swcLoaderOptions.hasReactRefresh, modularizeImports: undefined,
  optimizePackageImports: undefined, swcPlugins: undefined, compilerOptions: undefined,
  optimizeServerReact: undefined, jsConfig: swcLoaderOptions.jsConfig,
  supportedBrowsers: swcLoaderOptions.supportedBrowsers, swcCacheDir: swcLoaderOptions.swcCacheDir,
  relativeFilePathFromRoot: path.relative(__dirname, userFilename),
  serverComponents: swcLoaderOptions.serverComponents,
  serverReferenceHashSalt: swcLoaderOptions.serverReferenceHashSalt,
  bundleLayer: swcLoaderOptions.bundleLayer, esm: swcLoaderOptions.esm,
  cacheHandlers: undefined, useCacheEnabled: undefined, trackDynamicImports: false,
});

const baseOptions = { ...userSwcOptions, filename: userFilename, sourceMaps: false, inlineSourcesContent: false, sourceFileName: userFilename };
const source = 'const x: number = 1;';

// Find the field at error column 1061
const fullJson = JSON.stringify(baseOptions);
console.log('Full config length:', fullJson.length);
console.log('Field at ~1061:', fullJson.substring(1045, 1090));

// Try removing fields one at a time to find the first problematic one
const allTopKeys = Object.keys(baseOptions);
console.log('All top-level keys:', allTopKeys.join(', '));

// Try with each field added back, starting from stripped
const KNOWN_SAFE = ['jsc', 'sourceMaps', 'removeConsole', 'reactRemoveProperties', 'relay', 'serverActions', 'pagesDir', 'filename', 'inlineSourcesContent', 'sourceFileName'];

async function testWithFields(fields) {
  const opts = {};
  fields.forEach(k => { opts[k] = baseOptions[k]; });
  try {
    await swc.transform(source, opts);
    return true;
  } catch(e) {
    return false;
  }
}

// Binary search to find the problematic fields
const candidateFields = allTopKeys.filter(k => !KNOWN_SAFE.includes(k));
console.log('\nCandidate problematic fields:', candidateFields.join(', '));

// Test each candidate individually
for (const field of candidateFields) {
  const opts = { ...baseOptions };
  // Remove only this field
  delete opts[field];
  try {
    await swc.transform(source, opts);
    console.log(`Removing "${field}": still fails (other issues)`);
  } catch(e) {
    const col = String(e).match(/column (\d+)/)?.[1];
    console.log(`Removing "${field}": FAILS at column ${col}`);
  }
}

// Test with ALL candidate fields removed
const allRemoved = { ...baseOptions };
candidateFields.forEach(k => delete allRemoved[k]);
try {
  await swc.transform(source, allRemoved);
  console.log('\nRemoving ALL candidates: SUCCESS');
} catch(e) {
  console.log('\nRemoving ALL candidates: FAILS -', String(e).substring(0, 100));
}
