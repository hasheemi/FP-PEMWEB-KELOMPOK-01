# Dokumentasi Upload & Object Storage — WasteResik

Dokumen ini mencatat konfigurasi penyimpanan gambar, batas ukuran, dan hasil pengujian
API + frontend untuk fitur upload.

---

## 1. Ringkasan

| Aspek | Nilai |
|---|---|
| Penyimpanan | **Neon Object Storage** (S3-compatible) |
| Bucket | `uploads` (akses `public_read`) |
| Branch | `production` (`br-crimson-haze-bi5mexs4`) |
| Region | `aws-ap-southeast-1` |
| Endpoint | `https://br-crimson-haze-bi5mexs4.storage.c-5.ap-southeast-1.aws.neon.tech` |
| Library upload | `busboy` (multipart parser) + `@aws-sdk/client-s3` |
| Library lama | **multer dihapus** (sudah di-uninstall) |
| Fallback | disk lokal `uploads/` hanya jika kredensial S3 kosong |

### Batas ukuran

| Jenis gambar | Field multipart | Batas | Alasan |
|---|---|---|---|
| Foto bukti setoran | `foto` | **2 MB** | foto kamera HP, cukup untuk bukti |
| Gambar merchandise | `gambar` | **5 MB** | foto produk, butuh detail lebih tinggi |

Format yang diterima: **JPG, PNG, WEBP**. Selain itu ditolak `400`.

Konstanta ada di `src/config/env.js`:

```js
export const MAX_FOTO_BYTES = 2 * MB;
export const MAX_GAMBAR_BYTES = 5 * MB;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
```

---

## 2. Arsitektur

```
Client (FormData)
      │
      ▼
busboy (middleware/multipart)  ← tidak menulis file sementara, buffer di memori
      │  cek ukuran & MIME
      ▼
uploadImage()  →  S3 PutObjectCommand  →  bucket Neon `uploads`
      │
      ▼
Simpan URL publik ke Postgres (Setoran.fotoUrl / Merchandise.gambarUrl)
```

### Struktur key

```
uploads/                       ← nama bucket
├── setoran/2026-12-13/<timestamp>-<uuid8>.png
└── merchandise/2026-12-13/<timestamp>-<uuid8>.png
```

URL yang disimpan: `{AWS_ENDPOINT_URL_S3}/uploads/{key}` — bisa langsung dipakai
di `<img src>` tanpa token karena bucket `public_read`.

### File terkait

| File | Peran |
|---|---|
| `src/config/env.js` | batas ukuran, MIME, kredensial S3, `STORAGE_ENABLED` |
| `src/config/storage.js` | `S3Client` (`forcePathStyle: true` — wajib untuk Neon) |
| `src/middlewares/upload.js` | `multipart()`, `uploadImage()`, `deleteImage()`, `keyFromUrl()` |
| `src/routes/setoran.routes.js` | `multipart({ fileField: 'foto', maxBytes: MAX_FOTO_BYTES })` |
| `src/routes/merchandise.routes.js` | `multipart({ fileField: 'gambar', maxBytes: MAX_GAMBAR_BYTES })` |
| `src/controllers/setoran.controller.js` | unggah foto → simpan `fotoUrl` |
| `src/controllers/merchandise.controller.js` | unggah gambar, hapus gambar lama saat diganti |
| `neon.ts` | deklarasi bucket (infrastructure as code) |

---

## 3. Setup (sudah dijalankan)

```bash
npm install -g neon@latest
neon login                       # sign-in browser
neon init -y --project-id frosty-thunder-69169483 \
     --branch production --services postgres,object-storage
neon config add bucket uploads
neon deploy                      # buat bucket + tarik env AWS_* ke .env
```

`neon deploy` mengisi otomatis ke `.env`:

```
AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
AWS_ENDPOINT_URL_S3, AWS_REGION
```

`neon.ts`:

```ts
export default defineConfig({
  buckets: {
    uploads: { access: 'public_read' },
  },
});
```

### Endpoint cek status

```http
GET /storage-check
```

```json
{
  "storage": "neon-object-storage",
  "bucket": "uploads",
  "endpoint": "https://br-crimson-haze-bi5mexs4.storage.c-5.ap-southeast-1.aws.neon.tech"
}
```

Jika kredensial belum diisi, `storage` bernilai `local-fallback` dan file ditulis ke
folder `uploads/` lokal (dipakai untuk pengembangan tanpa akses Neon).

---

## 4. Kontrak API

### 4.1 Buat merchandise — `POST /merchandise` (PEMBINA)

Mendukung **dua** bentuk body:

**a. JSON** (tanpa file)

```json
{ "nama": "Tote Bag", "poinDibutuhkan": 500, "stok": 10, "isActive": true }
```

**b. multipart/form-data** (dengan file)

| Field | Tipe | Wajib |
|---|---|---|
| `nama` | text | ya |
| `poinDibutuhkan` | number | ya |
| `stok` | number | tidak (default 0) |
| `isActive` | `true`/`false` | tidak (default true) |
| `gambar` | file (≤5MB) | tidak |

### 4.2 Ubah merchandise — `PUT /merchandise/:id` (PEMBINA)

Body sama seperti create (semua field opsional). Jika `gambar` dikirim, gambar lama
**dihapus** dari bucket lalu diganti. Jika tidak, `gambarUrl` lama dipertahankan.

### 4.3 Ajukan setoran — `POST /setoran` (WARGA)

`multipart/form-data`:

| Field | Tipe | Wajib |
|---|---|---|
| `grupId` | number | ya |
| `catatan` | text | tidak |
| `detail` | JSON string `[{kategoriId, jumlah}]` | ya (min 1) |
| `foto` | file (≤2MB) | tidak |

---

## 5. Hasil Pengujian API

Dijalankan langsung ke `http://127.0.0.1:3005` dengan data nyata di NeonDB.
**21/21 lulus.**

### 5.1 Merchandise

| ID | Kasus | Ekspektasi | Hasil |
|---|---|---|---|
| M1 | Create JSON valid | 201 | ✅ 201 |
| M2 | Create multipart + PNG kecil | 201 | ✅ 201 |
| M3 | Create multipart PNG **4MB** (limit 5MB) | 201 | ✅ 201 |
| M4 | Create multipart PNG **6MB** | 400 | ✅ 400 `Ukuran gambar maksimal 5MB` |
| M5 | MIME `text/plain` | 400 | ✅ 400 `Format gambar harus JPG, PNG, atau WEBP` |
| M6 | Field tidak valid (`nama:"A"`, poin 0, stok -1) | 400 | ✅ 400 + `details` per field |
| M7 | Warga create merchandise | 403 | ✅ 403 |
| M8 | Tanpa token | 401 | ✅ 401 |
| M9 | Update ganti gambar | 200 | ✅ 200, URL baru, **gambar lama terhapus dari bucket** |
| M10 | Update `isActive=false` (string multipart) | 200 | ✅ 200, tersimpan sebagai `boolean false` |
| M11 | Update id tidak ada | 404 | ✅ 404 |

### 5.2 Setoran

| ID | Kasus | Ekspektasi | Hasil |
|---|---|---|---|
| S1 | Setoran + foto kecil | 201 | ✅ 201 |
| S2 | Foto **1.5MB** (limit 2MB) | 201 | ✅ 201 |
| S3 | Foto **3MB** | 400 | ✅ 400 `Ukuran foto maksimal 2MB` |
| S4 | Setoran tanpa foto | 201 | ✅ 201 (`fotoUrl: null`) |
| S5 | `detail` kosong | 400 | ✅ 400 `Minimal 1 detail setoran` |
| S6 | `grupId` tidak valid | 404 | ✅ 404 |

### 5.3 Object Storage

| ID | Kasus | Ekspektasi | Hasil |
|---|---|---|---|
| O1 | `GET /storage-check` | 200, `neon-object-storage` | ✅ 200 |
| O2 | Baca gambar merchandise via URL publik | 200, byte identik | ✅ 200, `byte identik: true` |
| O3 | Baca foto setoran via URL publik | 200 | ✅ 200 |
| O4 | Objek tidak ada | 404 | ✅ 404 |

Bukti bucket (via `ListObjectsV2`):

```
merchandise/2026-12-13/1797198108103-72118222.png   4096.1 KB   ← uji 4MB
merchandise/2026-12-13/1797198111687-194673b7.png      0.1 KB
setoran/2026-12-13/1797198113294-b4540d9b.png          0.1 KB
```

Bukti hapus otomatis saat ganti gambar:

```
gambar LAMA sudah terhapus: merchandise/2026-12-13/1797198106843-69af7b0a.png
```

---

## 6. Hasil Pengujian Frontend

Diuji melalui jalur nyata yang dipakai aplikasi: proxy Vite `http://127.0.0.1:5173/api`
dengan payload persis seperti yang dikirim form. **13/13 lulus.**

| ID | Kasus | Ekspektasi | Hasil |
|---|---|---|---|
| FE1 | App shell tersaji | 200 | ✅ 200 |
| FE2 | Logo SVG | 200 | ✅ 200 |
| FE3 | Logo PNG | 200 | ✅ 200 |
| FE4 | Login pembina via proxy | 200 + token | ✅ 200 |
| FE5 | Login warga via proxy | 200 + token | ✅ 200 |
| FE6 | List merchandise (`?isActive=true&page=1&limit=8`) | 200 | ✅ 200 (6 item) |
| FE7 | Form tambah merch (FormData + file) | 201 | ✅ 201, URL Neon |
| FE8 | Form edit merch (JSON, tanpa file) | 200 | ✅ 200 |
| FE9 | Form setor sampah (foto) | 201 | ✅ 201, URL Neon |
| FE10 | Dashboard warga (polling) | 200 | ✅ 200, `poin 216 = 250 − 34` |
| FE11 | `<img src>` gambar tanpa Authorization | 200 | ✅ 200 |
| FE12 | Form kirim file 6MB | 400 | ✅ 400 `Ukuran gambar maksimal 5MB` |
| FE13 | Request tanpa token (localStorage kosong) | 401 | ✅ 401 |

### Validasi di sisi klien

- `Merchandise.tsx` menolak file > 5MB **sebelum** request, dengan pesan
  `Ukuran gambar maksimal 5MB.`
- Preview gambar + ukuran file ditampilkan sebelum simpan.
- `SetorSampah.tsx` menolak file > 2MB dengan pesan `Ukuran foto maksimal 2MB.`

---

## 7. Catatan Teknis

1. **`forcePathStyle: true` wajib.** Neon Object Storage memakai path-style addressing;
   tanpa opsi ini request S3 akan gagal.
2. **Tanpa file sementara.** `busboy` mengalirkan buffer ke memori, jadi tidak ada
   file nyasar di disk sebelum validasi selesai.
3. **`stream.on('limit')`** memutus upload tepat saat melewati batas — respons `400`
   dikirim tanpa menyimpan objek ke bucket.
4. **Bucket `public_read`** dipakai agar `<img src>` tidak perlu presigned URL.
   Penulisan tetap memerlukan kredensial storage.
5. **Key berbasis tanggal + uuid** membuat URL immutable, sehingga aman diberi
   `Cache-Control: public, max-age=31536000, immutable`.
6. **Fallback lokal** menjaga pengembangan tetap jalan bila kredensial Neon belum ada;
   status terlihat di `/storage-check`.

---

## 8. Perintah Berguna

```bash
neon config status          # cek bucket & kredensial branch
neon config plan            # pratinjau perubahan
neon deploy                 # terapkan neon.ts + tarik env
neon buckets list           # daftar bucket
neon buckets object list uploads --prefix setoran/
```

Menjalankan backend:

```bash
cd backend && npm start     # http://localhost:3005
```
