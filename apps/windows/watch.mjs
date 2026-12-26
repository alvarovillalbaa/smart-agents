import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { watchCounts } from '../../services/control-plane/src/display/client.mjs';

function alertDesktop() {
  const root = process.env.SystemRoot;
  const shell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // Static text only. Keep the hub URL, display token and counts out of the child process.
  const command = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $icon = New-Object System.Windows.Forms.NotifyIcon
    try {
      $icon.Icon = [System.Drawing.SystemIcons]::Information
      $icon.Visible = $true
      $icon.ShowBalloonTip(5000, 'Smart Agents', 'Agent activity finished. Check your hub.', [System.Windows.Forms.ToolTipIcon]::Info)
      Start-Sleep -Seconds 6
    } finally { $icon.Dispose() }
  `;
  execFile(shell, ['-NoProfile', '-NonInteractive', '-STA', '-Command', command],
    { windowsHide: true, timeout: 15000, env: { SystemRoot: root, TEMP: process.env.TEMP, TMP: process.env.TMP } },
    error => { if (error) console.error('Desktop alert unavailable. Counts remain in this window.'); });
}

export async function showCounts(read, notify, print = console.log) {
  const counts = await read();
  print(new Date().toLocaleTimeString(), 'Running', counts.running, 'Waiting', counts.waiting,
    'Completed', counts.completed, 'Failed', counts.failed, 'Cancelled', counts.cancelled);
  if (counts.finished > 0) notify();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--sample') {
    console.log('Sample only. No desktop or hub access.');
    for (const finished of [0, 1]) await showCounts(() => ({
      running: 2 - finished, waiting: 1, completed: 8 + finished, failed: 0, cancelled: 0, finished
    }), () => console.log('Sample completion alert'));
  } else {
    if (process.platform !== 'win32') throw Error('Use Windows or run with --sample');
    let read;
    try { read = watchCounts(process.env.HUB_PUBLIC_URL, process.env.HUB_DISPLAY_TOKEN); }
    catch { throw Error('Configure an HTTPS HUB_PUBLIC_URL and a dedicated HUB_DISPLAY_TOKEN'); }
    console.log('Watching every 30 seconds. Press Ctrl+C to stop.');
    while (true) {
      try { await showCounts(read, alertDesktop); }
      catch (error) {
        if (error.revoked) { console.error('Display access ended.'); process.exitCode = 1; break; }
        console.error('Counts are stale. Retrying in 30 seconds.');
      }
      await sleep(30000);
    }
  }
}
