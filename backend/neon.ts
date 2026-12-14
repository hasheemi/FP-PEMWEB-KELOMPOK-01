import { defineConfig } from '@neon/config/v1';

/**
 * Konfigurasi Neon (infrastructure as code).
 * Provision bucket:   neon deploy        (alias `neon config apply`)
 * Ambil kredensial:   neon env pull
 */
export default defineConfig({
    buckets: {
        // public_read: bisa dibaca lewat <img src> tanpa signature,
        // penulisan tetap butuh kredensial storage.
        uploads: { access: 'public_read' },
    },
});
