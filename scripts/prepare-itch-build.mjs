import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = resolve(projectRoot, 'dist');
const itchRoot = resolve(projectRoot, 'itch-upload');
const indexPath = resolve(distRoot, 'index.html');

let html = await readFile(indexPath, 'utf8');

html = removeDevFileRedirect(html);
html = await inlineStyles(html);
html = await inlineModuleScripts(html);

await writeFile(indexPath, html);
await rm(itchRoot, { force: true, recursive: true });
await mkdir(itchRoot, { recursive: true });
await writeFile(resolve(itchRoot, 'index.html'), html);
await copyStaticAssets('level-art');
await copyStaticAssets('menu-art');
await copyStaticAssets('audio');

function removeDevFileRedirect(source) {
  return source.replace(
    /\s*<script>\s*if \(window\.location\.protocol === 'file:' && !window\.location\.pathname\.includes\('\/itch-upload\/'\)\) \{\s*window\.location\.replace\(new URL\('\.\/itch-upload\/index\.html', window\.location\.href\)\.href\);\s*\}\s*<\/script>/,
    '',
  );
}

async function inlineStyles(source) {
  const linkPattern = /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g;
  return replaceAsync(source, linkPattern, async (match, href) => {
    const css = await readDistAsset(href);
    return `<style>\n${css}\n</style>`;
  });
}

async function inlineModuleScripts(source) {
  const scriptPattern = /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g;
  return replaceAsync(source, scriptPattern, async (match, src) => {
    const js = await readDistAsset(src);
    return `<script type="module">\n${js.replaceAll('</script', '<\\/script')}\n</script>`;
  });
}

async function readDistAsset(assetPath) {
  const normalizedPath = assetPath.replace(/^\.\//, '');
  return readFile(resolve(distRoot, normalizedPath), 'utf8');
}

async function copyStaticAssets(relativePath) {
  await cp(resolve(distRoot, relativePath), resolve(itchRoot, relativePath), { force: true, recursive: true });
}

async function replaceAsync(source, pattern, replacer) {
  const replacements = await Promise.all([...source.matchAll(pattern)].map((match) => replacer(...match)));
  let index = 0;
  return source.replace(pattern, () => replacements[index++]);
}
