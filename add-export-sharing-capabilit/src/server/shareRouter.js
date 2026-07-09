===
import { Router } from 'express';
import { randomBytes } from 'crypto';

const store = new Map();
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function gc() {
  const now = Date.now();
  for (const [id, entry] of store) {
    if (now - entry.createdAt > TTL_MS) store.delete(id);
  }
}

setInterval(gc, 60 * 60 * 1000);

const shareRouter = Router();

shareRouter.post('/api/share', (req, res) => {
  const { data } = req.body;
  if (!data || typeof data !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid "data" field' });
  }
  if (Buffer.byteLength(data, 'utf8') > 512 * 1024) {
    return res.status(413).json({ error: 'Payload too large (max 512KB)' });
  }
  const id = randomBytes(8).toString('hex');
  store.set(id, { data, createdAt: Date.now() });
  res.status(201).json({ id });
});

shareRouter.get('/api/share/:id', (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f]{16}$/.test(id)) {
    return res.status(400).json({ error: 'Invalid share id' });
  }
  const entry = store.get(id);
  if (!entry || Date.now() - entry.createdAt > TTL_MS) {
    return res.status(404).json({ error: 'Shared prompt not found or expired' });
  }
  res.json({ data: entry.data, createdAt: entry.createdAt });
});

export default shareRouter;