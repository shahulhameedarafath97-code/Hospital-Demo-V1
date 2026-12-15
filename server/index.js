import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initSchema, seedIfEmpty } from './db.js';
import { listResource, createResource, updateResource, deleteResource, RESOURCES } from './resources.js';
import { workflowRouter } from './workflows.js';
import { aiRouter } from './ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initSchema();
seedIfEmpty();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

function getActor(req) {
  return {
    name: req.headers['x-actor-name'] || 'Dr. Arvind Mehta',
    role: req.headers['x-actor-role'] || 'Super Admin'
  };
}

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'HMS Backend', modules: 26, resources: Object.keys(RESOURCES).length });
});

app.use('/api/v1/workflows', workflowRouter);
app.use('/api/v1/ai', aiRouter);

app.get('/api/v1/resources/:resource', (req, res) => {
  const rows = listResource(req.params.resource, req.query);
  if (!rows) return res.status(404).json({ error: `Unknown resource: ${req.params.resource}` });
  res.json(rows);
});

app.post('/api/v1/resources/:resource', (req, res) => {
  const result = createResource(req.params.resource, req.body, getActor(req));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(result.data);
});

app.put('/api/v1/resources/:resource/:id', (req, res) => {
  const result = updateResource(req.params.resource, Number(req.params.id), req.body, getActor(req));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(result.data);
});

app.delete('/api/v1/resources/:resource/:id', (req, res) => {
  const result = deleteResource(req.params.resource, Number(req.params.id), getActor(req));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(result.data);
});

// Serve built React app in production
const distDir = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Aurelia HMS Server running at http://localhost:${PORT}`);
});
