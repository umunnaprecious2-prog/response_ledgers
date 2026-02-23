import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const getWebpackConfig = require('./node_modules/next/dist/build/webpack-config').default;
const loadConfig = require('./node_modules/next/dist/server/config').default;

const nextConf = await loadConfig('development', __dirname);

const config = await getWebpackConfig(__dirname, {
  buildId: 'dev',
  config: nextConf,
  dev: true,
  isServer: false,
  pagesDir: undefined,
  appDir: path.join(__dirname, 'src/app'),
  entrypoints: { app: {} },
  rewrites: { beforeFiles: [], afterFiles: [], fallback: [] },
  isEdgeRuntime: false,
  jsConfig: {},
  resolvedBaseUrl: undefined,
  supportedBrowsers: undefined,
  middlewareMatchers: undefined,
  noMangling: false,
});

const fileToExclude = /[/\\]app-next-dev\.js$/;
const testPath = 'C:\\Users\\user\\node_modules\\next\\dist\\client\\app-next-dev.js';

console.log('Regex matches Windows path:', fileToExclude.test(testPath));
console.log('Regex matches Unix path:', fileToExclude.test('/node_modules/next/dist/client/app-next-dev.js'));

// Apply the same patch logic as next.config.ts
function patchRules(rules) {
  for (const rule of rules) {
    if (!rule || typeof rule !== 'object') continue;
    if (Array.isArray(rule.oneOf)) patchRules(rule.oneOf);
    if (Array.isArray(rule.rules)) patchRules(rule.rules);

    const rawUse = rule.use;
    const uses = Array.isArray(rawUse) ? rawUse : rawUse ? [rawUse] : [];
    const hasSwc = uses.some(u =>
      u && typeof u === 'object' && typeof u.loader === 'string' && /next-swc-loader/.test(u.loader)
    );

    if (hasSwc) {
      console.log('Patching SWC rule, current exclude:', String(rule.exclude || 'none').substring(0, 80));
      if (!rule.exclude) {
        rule.exclude = fileToExclude;
      } else if (Array.isArray(rule.exclude)) {
        rule.exclude.push(fileToExclude);
      } else {
        rule.exclude = [rule.exclude, fileToExclude];
      }
      console.log('After patch exclude:', String(rule.exclude).substring(0, 100));
    }
  }
}

patchRules(config.module.rules);

// Now test if app-next-dev.js would be excluded from SWC
const swcRules = config.module.rules[18]?.oneOf || [];
let excluded = false;
for (const rule of swcRules) {
  if (!rule || typeof rule !== 'object') continue;
  const uses = Array.isArray(rule.use) ? rule.use : rule.use ? [rule.use] : [];
  const hasSwc = uses.some(u => u && typeof u === 'object' && typeof u.loader === 'string' && u.loader.includes('swc'));
  if (hasSwc && rule.exclude) {
    const excl = Array.isArray(rule.exclude) ? rule.exclude : [rule.exclude];
    const wouldExclude = excl.some(e => typeof e === 'string' ? testPath.includes(e) : e.test(testPath));
    if (wouldExclude) {
      console.log('SUCCESS: app-next-dev.js would be excluded from SWC');
      excluded = true;
      break;
    }
  }
}

if (!excluded) {
  console.log('PROBLEM: app-next-dev.js is NOT excluded from SWC after patching');
}

console.log('DONE');
