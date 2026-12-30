<h1 align="center">
  <a href="https://xzhrael.github.io/ravenkana/"><img src="docs/wordmark.svg" width="400" alt="Ravenkana"></a>
</h1>

<p align="center">
  Kartu belajar bahasa Jepang dengan arti bahasa Indonesia dan audio dalam dua kecepatan.
</p>
<p align="center">
  <a href="README.md">English</a> · <strong>Bahasa Indonesia</strong>
</p>
<p align="center">
  <a href="https://xzhrael.github.io/ravenkana/">Buka Ravenkana</a> ·
  <a href="#koleksi">Koleksi</a> ·
  <a href="#menjalankan-proyek">Menjalankan proyek</a> ·
  <a href="#kredit">Kredit</a>
</p>
<p align="center">
  <a href="https://github.com/xzhrael/ravenkana/actions/workflows/pages.yml"><img src="https://github.com/xzhrael/ravenkana/actions/workflows/pages.yml/badge.svg" alt="Build, pengujian, dan publikasi"></a>
</p>

## Koleksi

| Koleksi | Bab atau set | Kartu |
| --- | --- | ---: |
| [Minna no Nihongo I](https://xzhrael.github.io/ravenkana/kotoba/mnn-1/study/) | Bab 1–25 | 1.101 |
| [Minna no Nihongo II](https://xzhrael.github.io/ravenkana/kotoba/mnn-2/study/) | Bab 26–50 | 1.056 |
| [Kotoba JFT-Basic A2](https://xzhrael.github.io/ravenkana/kotoba/jft-basic/study/) | 18 set | 613 |
| [Kanji JFT-Basic A2](https://xzhrael.github.io/ravenkana/kanji/jft-basic/study/) | 76 set | 752 |

**Study** mengikuti urutan buku atau set. Ketuk kartu atau tekan Spasi untuk membaliknya. Misalnya, bagian depan menampilkan 名前 dan なまえ, sedangkan bagian belakang menampilkan *nama* dan *namae*. Pilih **Continue** untuk kembali ke kartu terakhir.

**Practice** mengacak kartu pilihanmu. Pilih **Again** untuk mengulangi kartu atau **Got it** untuk melanjutkan. Centang hijau menandai bab atau set yang seluruh kartunya kamu jawab dengan benar pada percobaan pertama.

Di layar sentuh, tarik ke bawah di bagian atas halaman Study atau Practice untuk memuat ulang. Gestur ini nonaktif saat sesi kartu sedang terbuka.

**Cards per set** berlaku di kedua mode. Ukuran awal Kotoba JFT adalah 35 kartu (1–60) dan Kanji JFT 10 kartu (1–30). Browser menyimpan pilihanmu untuk tiap koleksi. **Continue** tetap membuka kartu terakhir. Pilihan set dan centang hijau tersimpan terpisah untuk setiap ukuran.

Di [Kanji Practice](https://xzhrael.github.io/ravenkana/kanji/jft-basic/practice/), cara baca disembunyikan. Kamu bisa memilih set atau memasukkan nomor dan rentang kartu sendiri. Pisahkan dengan koma. Nomor yang masuk dalam beberapa rentang hanya dihitung sekali. Kartu 1–613 mengikuti urutan PDF *KANJI JFT*, kemudian dilanjutkan dengan 139 kartu tambahan.

Ketuk ikon kura-kura untuk mendengar pelafalan pelan. Atur volume lewat ikon pengeras suara di bagian atas. Progres dan pengaturan tersimpan di profil browser yang kamu gunakan untuk membuka situs ini.

## Menjalankan proyek

Gunakan Node.js 22.12+ dan Python 3.12. Jalankan dari direktori utama:

```sh
npm ci
npm run dev
```

Vite menjalankan antarmuka React dan TypeScript. Python mengekspor data koleksi sebelum server dimulai. Pertahankan `dist/audio/` dan `dist/fonts/` karena keduanya berisi rekaman asli dan font lokal.

### Situs statis dan API

```sh
python scripts/build.py
python -m http.server 8000 --bind 127.0.0.1 -d dist
```

Buka [situs lokal](http://127.0.0.1:8000/). GitHub Pages menggunakan hasil build statis yang sama. Untuk menjalankan FastAPI, hentikan server statis lalu jalankan perintah berikut dalam lingkungan virtual Python:

```sh
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Lihat [dokumentasi API](http://127.0.0.1:8000/docs) untuk mengakses koleksi dan bab. ID koleksi: `mnn1`, `mnn2`, `jft`, dan `kanji`.

### Pengujian

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python scripts/build.py
python -m unittest discover -s tests
python tests/smoke.py
```

GitHub Actions memindai riwayat Git dan hasil build dengan Gitleaks, menjalankan tes, lalu menerbitkan versi `main` yang lolos pemeriksaan.

[Panduan materi dan audio](docs/content.md) · [Glosarium](GLOSSARY.md)

## Kredit

- **VOICEVOX:冥鳴ひまり** · [Ketentuan VOICEVOX](https://github.com/VOICEVOX/voicevox_vvm/blob/0.16.1/TERMS.txt) · [Ketentuan pustaka suara](https://meimeihimari.wixsite.com/himari/terms-of-use)
- [Klee One](dist/fonts/KleeOne-OFL.txt) dan [Zen Maru Gothic](dist/fonts/ZenMaruGothic-OFL.txt) · SIL Open Font License 1.1
