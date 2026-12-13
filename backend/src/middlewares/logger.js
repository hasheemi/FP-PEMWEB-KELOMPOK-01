// Logger sederhana: JSON per request, durasi dihitung dengan hrtime.
// logger di terminalS
export const requestLogger = (req, res, next) => {
    const startedAt = process.hrtime.bigint();

    res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

        console.log(
            JSON.stringify({
                level,
                method: req.method,
                url: req.originalUrl,
                status: res.statusCode,
                durationMs: Number(durationMs.toFixed(2)),
                userId: req.user?.id ?? null,
                at: new Date().toISOString(),
            })
        );
    });

    next();
};
