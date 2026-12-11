# ALINT

## Deskripsi Proyek

ALINT (Aljabar Linier Interaktif) adalah platform pembelajaran mandiri berbasis web. Aplikasi menyediakan materi terstruktur yang mencakup 6 modul, 16 bab, dan 175 sub-materi, fitur Learn by Example, Mini Quiz, Final Exam, serta gamifikasi menggunakan maskot berdasarkan hasil belajar.

## Tim Pengembang

Kelompok 6, Teknik Informatika, Institut Teknologi Indonesia.

| Nama | NIM | Peran |
| --- | --- | --- |
| Meyrica Dianiken Cintami | 1152700026 | Project Leader |
| Lintang Kuncororini | 1152700002 | Desainer |
| Muhammad Azdriel Husain | 1152700032 | Analis |
| Tora Eldoardo Eko Putra | 1152700028 | Programmer |

## Teknologi

- Frontend: React, Vite, Tailwind CSS, Progressive Web App (PWA)
- Backend: Node.js, Express.js, Sequelize ORM, MySQL, JWT, Multer

## Struktur Direktori

```text
alint/
|-- backend/
|   |-- src/          Kode API, konfigurasi, model, route, dan seeder
|   |-- seed/         Seeder akun yang dijalankan secara eksplisit
|   |-- seed-data/    Dokumen sumber materi dan soal
|   `-- uploads/      Lokasi file unggahan dinamis
`-- frontend/
    |-- src/          Komponen, halaman, context, dan kode aplikasi React
    `-- public/       Aset statis, ikon PWA, manifest, dan service worker
```

## Prasyarat

- Node.js 20 atau lebih baru
- npm
- MySQL yang sedang berjalan

## Instalasi dan Konfigurasi

Pasang dependensi backend dan siapkan konfigurasi lokal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` sesuai pengaturan MySQL lokal. Pastikan database dapat dibuat oleh akun MySQL yang digunakan. Untuk production, atur `NODE_ENV=production` dan `JWT_SECRET` menjadi secret acak minimal 32 karakter. Jangan gunakan nilai placeholder dari `.env.example`.

Pasang dependensi frontend dan siapkan URL API:

```powershell
cd ..\frontend
npm install
Copy-Item .env.example .env
```

`VITE_API_URL` pada `frontend/.env` harus mengarah ke API backend, misalnya `http://127.0.0.1:3000/api`.

## Menyiapkan Materi

Jalankan seeder materi setelah MySQL aktif dan konfigurasi backend tersedia:

```powershell
cd ..\backend
npm run seed:alint
```

Seeder membaca dokumen sumber dari `backend/seed-data/`.

## Menjalankan Aplikasi

Jalankan backend di terminal pertama:

```powershell
cd backend
npm run dev
```

Jalankan frontend di terminal kedua:

```powershell
cd frontend
npm run dev
```

Buka URL frontend yang ditampilkan Vite, biasanya `http://localhost:5173`. Backend secara default berjalan di `http://localhost:3000`.

Untuk membuat build frontend production:

```powershell
cd frontend
npm run build
```
