import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { displayOrigin } from '../../services/control-plane/src/display/client.mjs';

const origin = displayOrigin(process.env.HUB_PUBLIC_URL);
const target = resolve(import.meta.dirname, '../../dist/smart-agents-webos');
await mkdir(resolve(target, '..'), { recursive: true });
await mkdir(target);
await copyFile(join(import.meta.dirname, 'appinfo.json'), join(target, 'appinfo.json'));
await writeFile(join(target, 'index.html'),
  '<!doctype html><meta charset="utf-8"><title>Smart Agents</title>' +
  '<script>location.replace(' + JSON.stringify(origin + '/display/') + ')</script>');
execFileSync('python3', [resolve(import.meta.dirname, '../../scripts/chrome-assets.py'), target, '--webos']);
console.log('Prepared hosted launcher in', target);
