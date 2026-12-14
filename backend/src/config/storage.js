import { S3Client } from '@aws-sdk/client-s3';
import {
    S3_ACCESS_KEY_ID,
    S3_ENDPOINT,
    S3_REGION,
    S3_SECRET_ACCESS_KEY,
    STORAGE_ENABLED,
} from './env.js';

// Neon Object Storage memakai path-style addressing (wajib)
export const s3 = new S3Client({
    region: S3_REGION,
    endpoint: S3_ENDPOINT || undefined,
    forcePathStyle: true,
    ...(STORAGE_ENABLED
        ? {
              credentials: {
                  accessKeyId: S3_ACCESS_KEY_ID,
                  secretAccessKey: S3_SECRET_ACCESS_KEY,
              },
          }
        : {}),
});

export { STORAGE_ENABLED };
