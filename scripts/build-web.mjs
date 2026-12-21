/**
 * 把浏览器 / PWA 版本复制成 Capacitor 可打包的静态站点。
 * 只复制运行时真正需要的文件，不把 tests、legacy、docs 等带进 APK。
 */

import { cp, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist', 'web');
const ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'version.json', 'yinji', 'assets'];

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

for (const item of ITEMS) {
  const source = path.join(ROOT, item);
  try {
    await stat(source);
  } catch {
    throw new Error(`缺少静态站点文件：${item}`);
  }
  await cp(source, path.join(OUT, item), { recursive: true });
}

console.log(`Web 静态包已生成：${OUT}`);
