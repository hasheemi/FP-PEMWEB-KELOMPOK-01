# WasteResik

**Pilah Sampahnya, Resik Kampungnya.**

WasteResik adalah aplikasi web bank sampah digital untuk lingkungan RT/RW dan desa. Warga mencatat setoran sampah terpilah (dengan foto bukti), pembina memverifikasi setoran, stok sampah per kategori bertambah otomatis, dan warga menerima poin yang dapat ditukar dengan merchandise daur ulang.

---

## Kelompok

| Nama | NRP | Peran |
|---|---|---|
| Hasheemi Rafsanjani | 5027251015 | Backend |
| Wildan Alfarezy | 5027251088 | Auth, Integrasi & UI |
| Muhammad Yusuf | 5027251067 | Dashboard Warga |
| Dafa Ridho Zhafif | 5027251129 | Dashboard Pembina |

---

## Tech Stack

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, Prisma ORM, Zod, JWT, bcryptjs |
| Database | PostgreSQL (Neon) |
| Storage | Neon Object Storage (S3-compatible) |

---

## Multi Role

Aplikasi membedakan dua peran yang disimpan pada kolom `User.role` (enum `WARGA` / `PEMBINA`). Otorisasi dilakukan middleware `auth` (verifikasi JWT) dan `authorize(role)` di setiap route.

| Peran | Hak Akses |
|---|---|
| **Warga** | Registrasi, join grup via kode undangan, ajukan setoran + foto, lihat histori & poin, tukar poin, lihat barang yang dimiliki |
| **Pembina** | Registrasi, buat grup + kode undangan, kelola kategori, verifikasi setoran (ACC / Tolak), kelola merchandise, proses penukaran, dashboard statistik grup |

---

## Alur Sistem

### 1. Registrasi & Grup

```
Pembina register → buat Grup (kode undangan 6 karakter otomatis)
Warga register → input kode undangan → join grup
```

### 2. Setoran Sampah

```
Warga ajukan setoran + foto
        │
        ▼
   [DIAJUKAN]
        │
        ├── Pembina ACC ──────► [DISETUJUI]  → stok grup +, poin warga +, log
        │                            │
        │                            └── Pembina selesaikan ──► [SELESAI]
        │
        ├── Pembina Tolak ────► [DITOLAK]
        └── Warga Batalkan ───► [DIBATALKAN]
```

ACC setoran dijalankan dalam satu transaksi database (ubah status + upsert stok + hitung ulang poin + log). ACC ganda ditolak dengan `409`.

### 3. Penukaran Poin

```
Warga ajukan penukaran (poin & stok dicek dari DB)
        │
        ▼
   [DIAJUKAN] ──► [DIPROSES] ──► [SELESAI]   ← barang sudah dimiliki
        │
        └── Ditolak ──► [DITOLAK]  (poin & stok dikembalikan)
```

Penukaran berstatus `DIPROSES` atau `SELESAI` dianggap **barang milik warga** dan tampil di halaman **Barang Saya**.

---

## ERD

```mermaid
erDiagram
    USER ||--o{ GRUP_ANGGOTA : "join"
    GRUP ||--o{ GRUP_ANGGOTA : "punya anggota"
    USER ||--o{ SETORAN : "menyetor"
    GRUP ||--o{ SETORAN : "menerima"
    SETORAN ||--|{ DETAIL_SETORAN : "berisi"
    KATEGORI ||--o{ DETAIL_SETORAN : "dipakai"
    GRUP ||--o{ STOK_GRUP : "menyimpan"
    KATEGORI ||--o{ STOK_GRUP : "dicatat"
    USER ||--o{ PENUKARAN : "menukar"
    PENUKARAN ||--|{ DETAIL_PENUKARAN : "berisi"
    MERCHANDISE ||--o{ DETAIL_PENUKARAN : "ditukar"
    USER ||--o{ LOG_AKTIVITAS : "melakukan"
    USER ||--o{ GRUP : "mengelola (pembina)"
    USER ||--o{ KATEGORI : "membuat (pembina)"

    USER {
      int id PK
      string nama
      string email UK
      string password
      string noHp
      enum role "WARGA|PEMBINA"
      int poin
      datetime createdAt
    }
    GRUP {
      int id PK
      string nama
      string alamat
      string kodeUndangan UK
      int pembinaId FK
      datetime createdAt
    }
    GRUP_ANGGOTA {
      int id PK
      int userId FK
      int grupId FK
      datetime joinedAt
    }
    KATEGORI {
      int id PK
      string nama
      enum satuan "KG|PCS"
      int poinPerSatuan
      boolean isActive
      int pembinaId FK
    }
    SETORAN {
      int id PK
      int userId FK
      int grupId FK
      enum status "DIAJUKAN|DISETUJUI|DITOLAK|DIBATALKAN|SELESAI"
      int totalPoin
      string fotoUrl
      string catatan
      string alasanTolak
      datetime createdAt
      datetime verifiedAt
    }
    DETAIL_SETORAN {
      int id PK
      int setoranId FK
      int kategoriId FK
      float jumlah
      int poin
    }
    STOK_GRUP {
      int id PK
      int grupId FK
      int kategoriId FK
      float jumlah
    }
    MERCHANDISE {
      int id PK
      string nama
      int poinDibutuhkan
      int stok
      string gambarUrl
      boolean isActive
    }
    PENUKARAN {
      int id PK
      int userId FK
      enum status "DIAJUKAN|DIPROSES|SELESAI|DITOLAK"
      int totalPoin
      datetime createdAt
    }
    DETAIL_PENUKARAN {
      int id PK
      int penukaranId FK
      int merchandiseId FK
      int jumlah
      int poin
    }
    LOG_AKTIVITAS {
      int id PK
      int userId FK
      string aksi
      string entitas
      int entitasId
      json detail
      datetime createdAt
    }
```

**Constraint penting**

- `User.email` unik
- `Grup.kodeUndangan` unik
- `GrupAnggota (userId, grupId)` unik — mencegah join ganda
- `StokGrup (grupId, kategoriId)` unik — satu baris stok per grup per kategori

---

## Struktur Folder

### Backend

```
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── docs/
│   └── upload-storage-testing.md
├── neon.ts                        # deklarasi bucket object storage
├── src/
│   ├── app.js                     # express app + mount semua route
│   ├── server.js                  # listen port 3005
│   ├── config/
│   │   ├── env.js                 # env & batas upload
│   │   ├── prisma.js              # PrismaClient singleton
│   │   └── storage.js             # S3Client (Neon Object Storage)
│   ├── middlewares/
│   │   ├── auth.js                # auth (JWT) + authorize(role)
│   │   ├── validate.js            # runner validasi Zod
│   │   ├── upload.js              # multipart (busboy) + uploadImage
│   │   ├── logger.js              # request logger JSON
│   │   └── errorHandler.js        # error terpusat + 404
│   ├── validators/                # skema Zod per modul
│   ├── controllers/               # logika bisnis per modul
│   ├── routes/                    # definisi endpoint per modul
│   └── utils/
│       ├── ApiError.js
│       └── helpers.js
└── .env.example
```

### Frontend

```
frontend/
├── public/                        # logo & aset statis
├── src/
│   ├── api/client.ts              # fetch wrapper + semua endpoint
│   ├── context/                   # AuthContext
│   ├── hooks/useAuth.ts
│   ├── components/
│   │   ├── Brand.tsx              # logo & wordmark WasteResik
│   │   ├── ProtectedRoute.tsx     # guard berdasarkan role
│   │   ├── auth/                  # AuthLayout, FormField
│   │   ├── common/                # Table, Pagination, Modal, Badge, dll
│   │   ├── warga/
│   │   └── pembina/
│   ├── layouts/
│   │   ├── WargaLayout.tsx
│   │   └── PembinaLayout.tsx
│   ├── pages/
│   │   ├── auth/                  # Login, Register
│   │   ├── warga/                 # Dashboard, Setor, Histori, Tukar, BarangSaya
│   │   └── pembina/               # Dashboard, Verifikasi, Kategori, Grup, Anggota, Merchandise
│   ├── types/                     # tipe TypeScript
│   ├── utils/format.ts
│   ├── routes.tsx
│   └── main.tsx
└── vite.config.ts                 # proxy /api -> backend
```

---

## Dokumentasi Route Backend

Base URL: `http://localhost:3005`
Autentikasi: header `Authorization: Bearer <token>`

### Health

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| GET | `/` | publik | Cek server (`{ message: "hello" }`) |
| GET | `/db-check` | publik | Tes koneksi database |
| GET | `/storage-check` | publik | Status object storage |

### Auth

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| POST | `/auth/register` | publik | Body `{ nama, email, password, noHp, role }` |
| POST | `/auth/login` | publik | Body `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | auth | Profil + daftar grup |

### Grup

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| POST | `/grup` | PEMBINA | Buat grup + kode undangan otomatis |
| GET | `/grup` | auth | List grup (warga: yang diikuti, pembina: miliknya) |
| POST | `/grup/join` | WARGA | Body `{ kodeUndangan }` |
| GET | `/grup/:id` | auth | Detail grup + anggota |
| GET | `/grup/:id/anggota` | PEMBINA | List anggota (`?search=&page=&limit=`) |

### Kategori

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| GET | `/kategori` | auth | List (`?search=&isActive=&page=&limit=`) |
| POST | `/kategori` | PEMBINA | Buat kategori |
| PUT | `/kategori/:id` | PEMBINA | Ubah kategori |
| DELETE | `/kategori/:id` | PEMBINA | Nonaktifkan (soft delete) |

### Setoran

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| POST | `/setoran` | WARGA | Multipart: `grupId`, `catatan`, `detail` (JSON), `foto` (≤2MB) |
| GET | `/setoran` | auth | List (`?search=&status=&grupId=&sortBy=&sortOrder=&page=&limit=`) |
| GET | `/setoran/:id` | auth | Detail setoran |
| PATCH | `/setoran/:id/acc` | PEMBINA | Setujui (transaksi: stok + poin + log) |
| PATCH | `/setoran/:id/tolak` | PEMBINA | Body `{ alasan }` |
| PATCH | `/setoran/:id/selesai` | PEMBINA | `DISETUJUI → SELESAI` |
| PATCH | `/setoran/:id/batal` | WARGA | `DIAJUKAN → DIBATALKAN` |

### Merchandise

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| GET | `/merchandise` | auth | List (`?search=&isActive=&page=&limit=`) |
| POST | `/merchandise` | PEMBINA | JSON atau multipart + `gambar` (≤5MB) |
| PUT | `/merchandise/:id` | PEMBINA | Ubah; ganti gambar akan menghapus gambar lama |
| DELETE | `/merchandise/:id` | PEMBINA | Nonaktifkan (soft delete) |

### Penukaran

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| POST | `/penukaran` | WARGA | Body `{ detail: [{ merchandiseId, jumlah }] }` |
| GET | `/penukaran` | auth | List (`?status=&search=&page=&limit=`) |
| GET | `/penukaran/:id` | auth | Detail penukaran |
| PATCH | `/penukaran/:id/proses` | PEMBINA | `DIAJUKAN → DIPROSES` |
| PATCH | `/penukaran/:id/selesai` | PEMBINA | `DIPROSES → SELESAI` |
| PATCH | `/penukaran/:id/tolak` | PEMBINA | Tolak + refund poin & stok |

> `GET /penukaran` mendukung banyak status sekaligus: `?status=DIPROSES,SELESAI`
> (dipakai halaman **Barang Saya**).

### Dashboard

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| GET | `/dashboard/warga` | WARGA | `{ poin, poinMasuk, poinDipakai, totalKg, perStatus, perStatusPenukaran, grafik6Bulan, historiTerbaru, penukaranTerbaru }` |
| GET | `/dashboard/pembina` | PEMBINA | `{ grup, totalAnggota, totalSetoran, perStatus, stokPerKategori, grafik }` (`?grupId=`) |

---

## Dokumentasi Route Frontend

| Path | Halaman | Akses |
|---|---|---|
| `/` | Redirect sesuai role | auth |
| `/login`, `/login/warga`, `/login/pembina` | Login | publik |
| `/register`, `/register/warga`, `/register/pembina` | Register | publik |
| `/warga/dashboard` | Dashboard Warga | WARGA |
| `/warga/setor` | Form Setor Sampah | WARGA |
| `/warga/histori` | Histori Setoran | WARGA |
| `/warga/setoran/:id` | Detail Setoran | WARGA |
| `/warga/tukar` | Tukar Poin | WARGA |
| `/warga/penukaran` | **Barang Saya** (barang yang sudah disetujui pembina) | WARGA |
| `/pembina/dashboard` | Dashboard Pembina | PEMBINA |
| `/pembina/verifikasi` | Verifikasi Setoran | PEMBINA |
| `/pembina/setoran/:id` | Detail + ACC/Tolak | PEMBINA |
| `/pembina/kategori` | CRUD Kategori | PEMBINA |
| `/pembina/grup` | Kelola Grup + Kode Undangan | PEMBINA |
| `/pembina/anggota` | List Anggota | PEMBINA |
| `/pembina/merchandise` | CRUD Merchandise + Penukaran | PEMBINA |
| `*` | Halaman 404 | publik |

---

## Menjalankan Proyek

### Backend

```bash
cd backend
cp .env.example .env        # isi DATABASE_URL, JWT_SECRET
npm install
npx prisma generate
npx prisma migrate deploy
npm start                   # http://localhost:3005
```

### Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Frontend mem-proxy `/api` ke `http://localhost:3005` (lihat `vite.config.ts`).

### Environment Backend

```env
DATABASE_URL="postgresql://user:pass@host-pooler.region.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://user:pass@host.region.aws.neon.tech/neondb?sslmode=require"
PORT=3005
JWT_SECRET=string-random-panjang

# Neon Object Storage (diisi oleh: neon env pull)
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_ENDPOINT_URL_S3=
AWS_REGION=
S3_BUCKET=uploads
```

---

## Aturan Bisnis

1. **Batasi perpindahan status** — state machine setoran & penukaran divalidasi di controller; transisi ilegal ditolak `400/409`.
2. **Validasi dari data tersimpan** — ACC dan penukaran mengecek stok & poin langsung dari database, bukan dari client.
3. **Cegah tindakan ganda** — ACC memakai `updateMany({ where: { id, status: 'DIAJUKAN' } })`; jika `count === 0` → `409` dan transaksi dibatalkan.
4. **Transaksi atomik** — semua mutasi multi-tabel dibungkus `prisma.$transaction` sehingga gagal sebagian = rollback penuh.
5. **Poin dihitung ulang** — saldo poin selalu dihitung dari transaksi (`setoran disetujui − penukaran aktif`) agar tidak terjadi drift.

---

## Dokumentasi Tambahan

- [`backend/docs/upload-storage-testing.md`](backend/docs/upload-storage-testing.md) — konfigurasi Neon Object Storage, batas upload (2MB foto setoran, 5MB gambar merchandise), dan hasil pengujian API + frontend.
