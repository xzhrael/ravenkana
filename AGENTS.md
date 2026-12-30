# AGENTS.md

## Build dan tes

- Dari root: `python scripts/build.py`, `python -m unittest discover -s tests`, lalu `python tests/smoke.py` (wajib lolos). Smoke test menjalankan server sendiri untuk `dist/` tanpa membangun ulang. Setup: `README.md`.
- Jalankan `npm ci` sebelum build. Edit komponen React di `src/App.tsx` dan `src/Flashcard.tsx`, CSS di `src/style.css`, serta navigasi dan sesi di `src/engine.ts`. Build membuat ulang `data/words.json` (booklet saja), rute halaman dan JSON koleksi di `dist/`. `scripts/catalog.py` dipakai bersama oleh build dan API.
- Jangan bersihkan `dist/`: build tidak membuat ulang `dist/audio/`. Pratinjau lewat `python -m http.server -d dist` agar audio bisa dimuat.

## Kosakata dan audio

- `data/words.txt` berisi booklet MNN I. Build menambahkan `supplement.txt` di akhir tiap bab agar indeks audio dan progres lama tetap cocok. `mnn2.txt` memakai nomor bab 26–50. `jft.txt` dan `kanji.txt` masing-masing mulai dari set 1.
- `scripts/import_cards.py` menimpa empat berkas tambahan. Batas bab mengacu pada urutan ekspor asli. Format teks di `GLOSSARY.md`; isi romaji manual di kolom 4 untuk frasa dan partikel.
- Jika jumlah kata booklet berubah, sesuaikan `expected` di `scripts/build_data.py`. Tes juga memeriksa `2 / 32` untuk Bab 1 setelah digabung.
- Saat mengacak, pertahankan `ch` dan `index` asli. `speak()` memakainya untuk memilih MP3 dan `[mulai, durasi]` di `data/clips*.json`.
- Rekam ulang kedua kecepatan jika kana, kanji, jumlah atau urutan kata berubah. Untuk perubahan arti atau romaji saja, cukup build dan tes.

Urutan rekam dari root (setup di `README.md`). Untuk empat berkas tambahan, tambahkan `--extra` pada ketiga perintah generator.

1. `python scripts/gen_audio.py --check`. Periksa `mismatch` meski perintah sukses. Pelafalan partikel は→wa dan へ→e wajar.
2. `python scripts/gen_audio.py` lalu `python scripts/gen_audio.py --slow`.
3. Build dan tes setelah rekaman karena build memeriksa jumlah klip dan keberadaan MP3.

## Keputusan pemilik (ubah hanya jika diminta)

- UI bahasa Inggris, arti bahasa Indonesia. Kredit `VOICEVOX:冥鳴ひまり` wajib tetap terlihat. Sertakan aset penting secara lokal.
- Mode terang saja, palet lavender/ungu. Hindari gaya cyberpunk atau templat AI generik. Animasikan semua komponen dan hormati `prefers-reduced-motion` di CSS dan JS.
- Desktop: sidebar bisa disembunyikan. HP/tablet: navigasi bawah mengambang dengan label hanya di tab aktif, tersembunyi selama sesi kartu.
- Klik kartu untuk membalik, tanpa tombol “Show answer”. Depan: kanji dan kana jika tersedia. Sembunyikan cara baca hanya di Practice koleksi Kanji. Kedua sisi punya audio normal dan pelan (ikon kura-kura).
- **Study:** satu bab sesuai urutan buku, tombol panah. Belakang: arti dan romaji, tanpa garis.
- **Practice:** acak hanya dalam satu koleksi, Again/Got it. Belakang: **arti saja**, tanpa garis. Centang hijau untuk bab/set penuh yang sempurna pada percobaan pertama; tetap bisa dipilih.
- Next mengangkat kartu melewati ring ke belakang tumpukan, Back sebaliknya. Cek tangkapan layar setelah mengubah ukuran teks, `.ring` atau lubang kartu (`.face::before`, `.blank::before`).
- `localStorage`: MNN I memakai `kotoba.{seen,picked,last,perfect}`, koleksi lain `kotoba.<koleksi>.<kunci>`, `kotoba.shut` dan `kotoba.volume` global. Jangan ubah tanpa migrasi.
