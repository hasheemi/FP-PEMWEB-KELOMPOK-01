import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';

const app = express();
const prisma = new PrismaClient();
const PORT = Number(process.env.PORT) || 3005;

// Middleware global
app.use(cors()); // izinkan semua origin
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// GET / -> hello
app.get('/', (req, res) => {
  res.json({ message: 'hello' });
});

// GET /db-check -> tes koneksi ke NeonDB
app.get('/db-check', async (req, res) => {
  const startedAt = Date.now();
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        current_database() AS database,
        current_user       AS "user",
        version()          AS version
    `;
    const info = rows[0] ?? {};

    res.json({
      status: 'ok',
      database: 'connected',
      latencyMs: Date.now() - startedAt,
      info: {
        database: info.database,
        user: info.user,
        version: info.version,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      latencyMs: Date.now() - startedAt,
      message: error.message,
    });
  }
});

// 404
app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

// Error handler terpusat
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

const server = app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});

// Graceful shutdown
const shutdown = async () => {
  console.log('\nMematikan server...');
  await prisma.$disconnect();
  server.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export default app;
