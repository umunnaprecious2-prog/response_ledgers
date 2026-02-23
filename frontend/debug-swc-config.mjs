import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const { getLoaderSWCOptions } = require('./node_modules/next/dist/build/swc/options');
const loadConfig = require('./node_modules/next/dist/server/config').default;
const getWebpackConfig = require('./node_modules/next/dist/build/webpack-config').default;
const swc = require('./node_modules/next/dist/build/swc');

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

// Test config for a user file (layout.tsx)
const userFilename = path.join(__dirname, 'src/app/layout.tsx');
const userSwcOptions = getLoaderSWCOptions({
  pagesDir: swcLoaderOptions.pagesDir, appDir: swcLoaderOptions.appDir, filename: userFilename,
  isServer: swcLoaderOptions.isServer, isPageFile: false, development: true,
  isCacheComponents: false, hasReactRefresh: swcLoaderOptions.hasReactRefresh,
  modularizeImports: swcLoaderOptions.nextConfig?.modularizeImports,
  optimizePackageImports: swcLoaderOptions.nextConfig?.experimental?.optimizePackageImports,
  swcPlugins: swcLoaderOptions.nextConfig?.experimental?.swcPlugins,
  compilerOptions: swcLoaderOptions.nextConfig?.compiler,
  optimizeServerReact: swcLoaderOptions.nextConfig?.experimental?.optimizeServerReact,
  jsConfig: swcLoaderOptions.jsConfig, supportedBrowsers: swcLoaderOptions.supportedBrowsers,
  swcCacheDir: swcLoaderOptions.swcCacheDir,
  relativeFilePathFromRoot: path.relative(__dirname, userFilename),
  serverComponents: swcLoaderOptions.serverComponents,
  serverReferenceHashSalt: swcLoaderOptions.serverReferenceHashSalt,
  bundleLayer: swcLoaderOptions.bundleLayer, esm: swcLoaderOptions.esm,
  cacheHandlers: swcLoaderOptions.nextConfig?.cacheHandlers,
  useCacheEnabled: swcLoaderOptions.nextConfig?.experimental?.useCache,
  trackDynamicImports: false,
});

const userProgrammaticOptions = { ...userSwcOptions, filename: userFilename, sourceMaps: false, inlineSourcesContent: false, sourceFileName: userFilename };
const userJson = JSON.stringify(userProgrammaticOptions);
console.log('User file config JSON length:', userJson.length);
console.log('Has cacheComponentsEnabled:', userJson.includes('cacheComponentsEnabled'));

// Simulate what the patched loaderTransform does (strip cacheComponentsEnabled)
if (userProgrammaticOptions.serverComponents && typeof userProgrammaticOptions.serverComponents === 'object') {
  delete userProgrammaticOptions.serverComponents.cacheComponentsEnabled;
}
const userJsonAfter = JSON.stringify(userProgrammaticOptions);
console.log('After strip JSON length:', userJsonAfter.length);

// Load bindings and try transforming a simple TS React file
console.log('\nLoading SWC bindings...');
await swc.loadBindings();
console.log('Bindings loaded');

const simpleTsx = `
import React from 'react';
export default function Page() {
  return <div>Hello</div>;
}
`;

try {
  const result = await swc.transform(simpleTsx, { ...userProgrammaticOptions, filename: 'test.tsx' });
  console.log('SWC transform succeeded for user TSX!');
  console.log('Output:', result.code.substring(0, 200));
} catch(e) {
  console.log('SWC transform FAILED for user TSX:', String(e).substring(0, 200));
  console.log('message:', String(e.message || '').substring(0, 100));
}
