<img src="src/ravenkana.svg" alt="" width="64" height="64">

# Ravenkana

[Buka Ravenkana](https://xzhrael.github.io/ravenkana/) · [Panduan materi dan audio](docs/content.md) · [Glosarium](GLOSSARY.md)

Belajar kosakata dan kanji Jepang dengan 3.522 kartu, arti bahasa Indonesia, dan rekaman pelafalan normal serta pelan.

| Koleksi | Cakupan | Kartu |
| --- | --- | ---: |
| [Minna no Nihongo I](https://xzhrael.github.io/ravenkana/kotoba/mnn-1/study/) | Bab 1–25 | 1.101 |
| [Minna no Nihongo II](https://xzhrael.github.io/ravenkana/kotoba/mnn-2/study/) | Bab 26–50 | 1.056 |
| [Kotoba JFT-Basic A2](https://xzhrael.github.io/ravenkana/kotoba/jft-basic/study/) | 31 set | 613 |
| [Kanji JFT-Basic A2](https://xzhrael.github.io/ravenkana/kanji/jft-basic/study/) | 38 set | 752 |

Di [Kanji Practice](https://xzhrael.github.io/ravenkana/kanji/jft-basic/practice/), isi **Card numbers** dengan `144-194, 220-270` untuk mengacak 102 kartu. Nomor 1–613 mengikuti PDF *KANJI JFT* dari pemilik proyek. Kartu tambahan menempati nomor 614–752. Nomor yang muncul di beberapa rentang hanya dihitung sekali.

## Belajar dan latihan

**Study** mengikuti urutan bab. Contoh: bagian depan menampilkan 名前 dan なまえ. Balik kartu untuk melihat *nama* dan *namae*. Gunakan panah untuk berpindah kartu.

**Practice** mengacak bab atau set yang dipilih dari satu koleksi. Khusus latihan Kanji, cara baca disembunyikan. Belakang kartu hanya menampilkan arti. Pilih **Again** untuk mengulangi kartu atau **Got it** jika sudah hafal. Centang hijau menandai bab atau set yang seluruh kartunya dijawab benar pada percobaan pertama. Bab yang sudah sempurna tetap bisa dipilih lagi.

Ketuk kartu atau tekan Spasi untuk membaliknya. Ikon kura-kura memutar pelafalan pelan. Atur volume 0–100% lewat ikon pengeras suara di kanan atas sesi.

Browser menyimpan progres, pilihan latihan, dan volume di `localStorage`. Tidak ada akun, sinkronisasi antarperangkat, atau pengiriman riwayat belajar ke API. Pengaturan ini terpisah untuk setiap alamat situs dan profil browser.

## Menjalankan proyek

Gunakan Python 3.12 dalam lingkungan virtual. Jalankan perintah berikut dari direktori utama:

```sh
python -m venv .venv
# Linux dan macOS: source .venv/bin/activate
# PowerShell: .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python scripts/build.py
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Buka [aplikasi](http://127.0.0.1:8000/) atau [dokumentasi API](http://127.0.0.1:8000/docs). Frontend memuat satu koleksi saat dipilih. FastAPI menyediakan dua endpoint baca:

| Permintaan | Hasil |
| --- | --- |
| `GET /api/v1/collections/mnn1.json` | Semua bab MNN I beserta indeks audio |
| `GET /api/v1/collections/mnn2/chapters/26` | Kartu dan indeks audio Bab 26 |

ID koleksi: `mnn1`, `mnn2`, `jft`, `kanji`. Untuk JFT dan Kanji, nomor bab pada API adalah nomor set.

## Build statis dan pengujian

`scripts/catalog.py` membaca materi dan memeriksa jumlah klip serta keberadaan MP3. FastAPI dan build statis menggunakan sumber yang sama. Build menghasilkan halaman untuk delapan rute dan satu berkas JSON per koleksi. Simpan `dist/audio/` dan `dist/fonts/` karena build memakai aset tersebut.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python scripts/build.py
python -m unittest discover -s tests -v
python tests/smoke.py
python -m http.server 8000 --bind 127.0.0.1 -d dist
```

GitHub Actions menjalankan Gitleaks, build, tes API, dan tes browser. Setelah pemeriksaan di `main` lulus, GitHub Pages menerbitkan isi `dist/`. Situs publik membaca JSON statis. Endpoint per bab dan `/docs` tersedia saat FastAPI dijalankan sendiri.

## Kredit dan hak pakai

- Suara: **VOICEVOX:四国めたん**. Pertahankan kredit ini jika menggunakan rekaman. Ikuti [ketentuan VOICEVOX](https://github.com/VOICEVOX/voicevox_vvm/blob/0.16.1/TERMS.txt) dan [ketentuan pustaka suara](https://zunko.jp/con_ongen_kiyaku.html), termasuk saat mengizinkan pihak lain memakai rekaman.
- Materi: booklet *Minna no Nihongo I Daftar Kosakata* dan enam ekspor kartu dari pemilik proyek, meliputi *Minna no Nihongo* I dan II (3A Corporation), kosakata DTA JFT-Basic A2, dan Kanji JFT-Basic A2. Batas bab pada ekspor MNN diperkirakan dari urutan kata. Ravenkana merupakan alat belajar independen. Hak materi tetap pada pemilik masing-masing. Periksa izin sebelum mendistribusikan ulang.
- Font lokal: [Klee One](dist/fonts/KleeOne-OFL.txt), © 2020 The Klee Project Authors, dan [Zen Maru Gothic](dist/fonts/ZenMaruGothic-OFL.txt), © 2021 The Zen Maru Gothic Project Authors. Keduanya berupa subset dengan lisensi SIL Open Font License 1.1.
- Ikon [Ravenkana](src/ravenkana.svg) menggabungkan katakana カ dengan siluet gagak. Ikon antarmuka dibuat sebagai SVG lokal.
