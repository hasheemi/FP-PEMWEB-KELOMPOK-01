import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';

import { requestLogger } from './middlewares/logger.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { UPLOAD_DIR } from './middlewares/upload.js';
import prisma from './config/prisma.js';

import authRoutes from './routes/auth.routes.js';
import grupRoutes from './routes/grup.routes.js';
import kategoriRoutes from './routes/kategori.routes.js';
import setoranRoutes from './routes/setoran.routes.js';
import merchandiseRoutes from './routes/merchandise.routes.js';
import penukaranRoutes from './routes/penukaran.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

const app = express();

// Global middleware
app.use(requestLogger);
app.use(cors());
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// Health check
app.get('/', (req, res) => {
    res.json({ message: 'hello' });
});

// cek koneksi
app.get('/db-check', async (req, res) => {
    const startedAt = Date.now();
    try {
        const [info] = await prisma.$queryRaw`
      SELECT current_database() AS database, current_user AS "user", version() AS version
    `;
        res.json({
            status: 'ok',
            database: 'connected',
            latencyMs: Date.now() - startedAt,
            info,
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

// Feature routes
// include route
app.use('/auth', authRoutes);
app.use('/grup', grupRoutes);
app.use('/kategori', kategoriRoutes);
app.use('/setoran', setoranRoutes);
app.use('/merchandise', merchandiseRoutes);
app.use('/penukaran', penukaranRoutes);
app.use('/dashboard', dashboardRoutes);

// 404 & error handler
app.use(notFound);
app.use(errorHandler);

export default app;
