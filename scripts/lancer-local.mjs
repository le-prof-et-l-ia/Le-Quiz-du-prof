// Lance conjointement le serveur temps réel local (Wrangler, port 8787) et l'interface Vite (port 3005).
import { spawn } from 'node:child_process';
import os from 'node:os';

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

function detecterIpLan() {
  const regexVpn = /vpn|wireguard|tailscale|zerotier|tap|tun|vethernet|wsl|docker|vmware|virtual|hyper-v|loopback|nordlynx|proton|mullvad/i;
  const regexLan = /wi-fi|wifi|wlan|ethernet|en0|eth/i;
  const candidates = [];

  for (const [iface, infos] of Object.entries(os.networkInterfaces())) {
    if (!infos) continue;
    for (const info of infos) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('127.') || info.address.startsWith('169.254.')) continue;
      let score = regexVpn.test(iface) ? -100 : regexLan.test(iface) ? 30 : 0;
      if (info.address.startsWith('192.168.')) score += 40;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(info.address)) score += 25;
      else if (info.address.startsWith('10.')) score += 10;
      candidates.push({ address: info.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || null;
}

function startProc(label, args) {
  const child = spawn(npxCmd, args, {
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${label}] arrêté avec le code ${code}`);
    }
  });
  return child;
}

const ipLan = detecterIpLan();

console.log('Démarrage de Le Quiz du prof en local :');
console.log('- Serveur de salles : http://127.0.0.1:8787');
console.log('- Interface PC      : http://localhost:3005');
if (ipLan) {
  console.log(`- Accès téléphone   : http://${ipLan}:3005 (même réseau Wi-Fi)`);
}

const worker = startProc('worker', ['wrangler', 'dev', '--config', 'worker/wrangler.jsonc', '--port', '8787', '--ip', '127.0.0.1']);
const vite = startProc('vite', ['vite', '--port', '3005', '--host']);

function shutdown() {
  for (const child of [worker, vite]) {
    if (!child.killed) {
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore
      }
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
