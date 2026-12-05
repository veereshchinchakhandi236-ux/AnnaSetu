import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function autoLocalBackendPlugin(proxyTarget: string, apiUrl: string): Plugin {
  let backendProcess: any = null;
  let bootPromise: Promise<boolean> | null = null;

  const isLocalTarget = (() => {
    if (apiUrl) return false;
    try {
      const parsed = new URL(proxyTarget);
      return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    } catch {
      return false;
    }
  })();

  const getHostPort = () => {
    try {
      const parsed = new URL(proxyTarget);
      return {
        host: parsed.hostname === 'localhost' ? '127.0.0.1' : parsed.hostname,
        port: Number(parsed.port) || 5000,
      };
    } catch {
      return { host: '127.0.0.1', port: 5000 };
    }
  };

  const checkPortOpen = async (host: string, port: number): Promise<boolean> => {
    const netMod = await import('node:net' as string);
    return new Promise((resolve) => {
      const socket = netMod.connect({ host, port });
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
      socket.setTimeout(500, () => {
        socket.destroy();
        resolve(false);
      });
    });
  };

  const ensureBackendRunning = async (): Promise<boolean> => {
    if (!isLocalTarget) return true;
    const { host, port } = getHostPort();
    if (await checkPortOpen(host, port)) {
      return true;
    }

    if (bootPromise) return bootPromise;

    bootPromise = (async () => {
      try {
        const fsMod = await import('node:fs' as string);
        const pathMod = await import('node:path' as string);
        const cpMod = await import('node:child_process' as string);

        const backendDir = pathMod.resolve(process.cwd(), '../backend');
        const backendPkg = pathMod.join(backendDir, 'package.json');
        if (!fsMod.existsSync(backendPkg)) {
          return false;
        }

        const distEntry = pathMod.join(backendDir, 'dist', 'index.js');
        const tsxCli = pathMod.join(backendDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
        const srcEntry = pathMod.join(backendDir, 'src', 'index.ts');

        let args: string[] | null = null;
        if (fsMod.existsSync(distEntry)) {
          args = [distEntry];
        } else if (fsMod.existsSync(tsxCli) && fsMod.existsSync(srcEntry)) {
          args = [tsxCli, srcEntry];
        }

        if (!args) return false;

        console.log('[vite] Backend not detected on port ' + port + '. Starting local backend...');
        backendProcess = cpMod.spawn((globalThis as any).process.execPath, args, {
          cwd: backendDir,
          env: {
            ...(globalThis as any).process.env,
            PORT: String(port),
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        backendProcess.stdout?.on('data', (chunk: any) => {
          const line = String(chunk).trim();
          if (line) console.log(`[backend] ${line}`);
        });
        backendProcess.stderr?.on('data', (chunk: any) => {
          const line = String(chunk).trim();
          if (line) console.error(`[backend] ${line}`);
        });
        backendProcess.on('exit', () => {
          backendProcess = null;
        });

        const deadline = Date.now() + 8000;
        while (Date.now() < deadline) {
          if (await checkPortOpen(host, port)) {
            return true;
          }
          await new Promise((r) => setTimeout(r, 200));
        }
        return false;
      } finally {
        bootPromise = null;
      }
    })();

    return bootPromise;
  };

  const stopSpawnedBackend = () => {
    if (backendProcess) {
      try {
        backendProcess.kill();
      } catch {
        // Ignore cleanup errors
      }
      backendProcess = null;
    }
  };

  return {
    name: 'annasetu-auto-local-backend',
    apply: 'serve',
    async configureServer(server) {
      await ensureBackendRunning();

      server.middlewares.use('/api', async (_req, _res, next) => {
        if (isLocalTarget) {
          const { host, port } = getHostPort();
          if (!(await checkPortOpen(host, port))) {
            await ensureBackendRunning();
          }
        }
        next();
      });

      server.httpServer?.once('close', stopSpawnedBackend);
      (globalThis as any).process?.once('exit', stopSpawnedBackend);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000';
  const apiUrl = (env.VITE_API_URL || '').trim();

  const attachProxyErrorHandler = (proxy: any) => {
    proxy.on('error', (_err: any, _req: any, res: any) => {
      if (res && !res.headersSent && typeof res.writeHead === 'function') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: `Backend API server is not reachable at ${proxyTarget}. Start the backend server (cd backend && npm run dev).`,
            code: 'BACKEND_UNREACHABLE',
          })
        );
      }
    });
  };

  return {
    plugins: [react(), autoLocalBackendPlugin(proxyTarget, apiUrl)],
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          configure: attachProxyErrorHandler,
        },
        '/uploads': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          configure: attachProxyErrorHandler,
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
          configure: (proxy: any) => {
            proxy.on('error', () => {
              // Suppress noisy proxy disconnect stack when backend restarts
            });
          },
        },
      },
    },
  };
});
