import app from './app.js';
import prisma from './config/prisma.js';
import { PORT } from './config/env.js';

// handle server runner
const server = app.listen(PORT, () => {
    console.log(
        JSON.stringify({ level: 'info', message: `Server berjalan di http://localhost:${PORT}` })
    );
});

const shutdown = async signal => {
    console.log(
        JSON.stringify({ level: 'info', message: `Menerima ${signal}, mematikan server...` })
    );
    await prisma.$disconnect();
    server.close(() => process.exit(0));
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
