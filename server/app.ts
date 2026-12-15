import express from 'express';
import cors from 'cors';
import { handleApiRequest } from './apiRouter.ts';

export function createApiApp() {
  const app = express();
  app.use(cors());
  app.use(express.raw({ type: '*/*', limit: '2mb' }));

  app.use('/api', async (req, res) => {
    try {
      const protocol = req.protocol || 'http';
      const host = req.get('host') || 'localhost:5173';
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) {
          v.forEach((val) => headers.append(k, val));
        } else if (typeof v === 'string') {
          headers.set(k, v);
        }
      }

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const body =
        hasBody && req.body && Buffer.isBuffer(req.body) && req.body.length > 0
          ? new Uint8Array(req.body)
          : undefined;

      const webReq = new Request(fullUrl, { method, headers, body });
      const webRes = await handleApiRequest(webReq);

      res.status(webRes.status);
      webRes.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const arrBuf = await webRes.arrayBuffer();
      res.send(Buffer.from(arrBuf));
    } catch (err) {
      console.error('[API Error]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}
