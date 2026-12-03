import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import os from 'node:os';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const REGEX_VPN_OU_VIRTUEL =
  /vpn|wireguard|tailscale|zerotier|tap|tun|vethernet|wsl|docker|vmware|virtual|hyper-v|loopback|nordlynx|proton|mullvad/i;
const REGEX_LAN_PRIORITAIRE = /wi-fi|wifi|wlan|ethernet|en0|eth/i;

function scoreInterfaceLan(iface: string, address: string): number {
  let score = 0;
  if (REGEX_VPN_OU_VIRTUEL.test(iface)) {
    score -= 100;
  } else if (REGEX_LAN_PRIORITAIRE.test(iface)) {
    score += 30;
  }

  if (address.startsWith('192.168.')) {
    score += 40;
  } else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) {
    score += 25;
  } else if (address.startsWith('10.')) {
    score += 10;
  }
  return score;
}

function detecterAdressesLan(): Array<{ iface: string; address: string }> {
  const interfaces = os.networkInterfaces();
  const candidates: Array<{ iface: string; address: string; score: number }> = [];

  for (const [iface, infos] of Object.entries(interfaces)) {
    if (!infos) continue;
    for (const info of infos) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('127.') || info.address.startsWith('169.254.')) continue;
      candidates.push({
        iface,
        address: info.address,
        score: scoreInterfaceLan(iface, info.address),
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.iface.localeCompare(b.iface));
  return candidates.map(({ iface, address }) => ({ iface, address }));
}

function lanInfoPlugin(): Plugin {
  return {
    name: 'lequizduprof-lan-info',
    configureServer(server) {
      server.middlewares.use('/__lan-info', (_req, res) => {
        const adresses = detecterAdressesLan();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(
          JSON.stringify({
            preferred: adresses[0]?.address || null,
            addresses: adresses,
            port: server.config.server.port || 3005,
          })
        );
      });
    },
  };
}

const workerPort = process.env.VITE_WORKER_PORT || '8787';

// Application navigateur : chemins relatifs pour pouvoir la servir depuis un sous-dossier.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), lanInfoPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  server: {
    host: true,
    port: 3005,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${workerPort}`,
        changeOrigin: true,
      },
      '/ws': {
        target: `ws://127.0.0.1:${workerPort}`,
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
