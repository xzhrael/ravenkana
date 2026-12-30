# Memperbarui materi Ravenkana

Jalankan perintah dari direktori utama repo. Lihat [format kosakata](../GLOSSARY.md) dan [kredit](../README.id.md#kredit).

Materi berasal dari booklet *Minna no Nihongo I Daftar Kosakata*, enam ekspor kartu MNN dan JFT, serta PDF *KANJI JFT* dari pemilik proyek. Hak atas materi tetap pada pemilik masing-masing. Periksa izin sebelum mendistribusikan ulang.

## Impor ulang

`python scripts/import_cards.py "<folder JSON>"` membaca enam ekspor asli dan menimpa `data/supplement.txt`, `data/mnn2.txt`, `data/jft.txt`, dan `data/kanji.txt`. Build biasa cukup memakai berkas teks di repo.

Ekspor MNN tidak mencantumkan batas bab. `starts` di skrip berisi perkiraan indeks awal tiap bab berdasarkan urutan kata. Periksa ulang bila ekspor berubah. MNN I mempertahankan urutan booklet dan menambahkan entri baru di akhir bab. Set JFT mengikuti nomor asli, termasuk entri berulang, maksimal 20 kartu per set. Koreksi ejaan, cara baca, dan arti disimpan di skrip impor agar tetap berlaku saat impor ulang.

## Rekam ulang audio
Hanya perlu jika kata berubah. Perlu `ffmpeg`. Langkah di bawah diuji di Linux x64; untuk OS lain ambil berkas yang sesuai dari halaman release masing-masing.

```bash
mkdir -p .voicevox/ort .voicevox/dic && cd .voicevox
git clone --depth 1 --branch 0.16.1 https://github.com/VOICEVOX/voicevox_vvm vvm
curl -LO https://github.com/VOICEVOX/voicevox_core/releases/download/0.16.1/voicevox_core-0.16.1-cp310-abi3-manylinux_2_34_x86_64.whl
curl -LO https://github.com/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz
curl -LO https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz
tar xzf voicevox_onnxruntime*.tgz -C ort && tar xzf open_jtalk_dic*.tar.gz -C dic
cd .. && python -m venv .venv && . .venv/bin/activate && pip install .voicevox/*.whl

python scripts/gen_audio.py --check
python scripts/gen_audio.py          # sekitar 10 menit
python scripts/gen_audio.py --slow   # sekitar 15 menit
python scripts/build.py
```

Perintah di atas untuk booklet MNN I. Untuk empat berkas tambahan, gunakan `--extra` saat memeriksa dan merekam kedua kecepatan:

```bash
python scripts/gen_audio.py --extra --check
python scripts/gen_audio.py --extra
python scripts/gen_audio.py --extra --slow
python scripts/build.py
python tests/smoke.py
```

Untuk memperbarui hanya beberapa bab atau set tambahan, tambahkan `--only=mnn2:38,jft:12` (contoh) pada ketiga perintah `--extra`. Daftar ini harus mencakup semua kelompok yang berubah. Jika jumlah kelompok berubah, rekam ulang seluruh koleksi.

Clone `vvm` berukuran beberapa GB. Generator ini hanya perlu `vvm/vvms/1.vvm` untuk VOICEVOX:冥鳴ひまり (ノーマル, ID 14). Di Windows x64 gunakan wheel Windows dan ekstrak runtime Windows ke `ort/` sehingga `ort/*/lib/voicevox_onnxruntime.dll` tersedia. Set `VOICEVOX_DIR` jika foldernya bukan `.voicevox`.

## Catatan
- 35 entri booklet yang keliru sudah dikoreksi; teks aslinya tersimpan di `data/words.txt`.
- Romaji dibuat dari kana, dengan penyesuaian manual untuk sejumlah frasa dan partikel.
- Kanji memakai 613 entri pertama `data/kanji.txt` sebagai acuan urutan PDF. Saat impor ulang, `scripts/kanji.py` menambahkan pasangan tulisan dan bacaan yang belum ada mulai set 32. `data/kanji_legacy.json` memetakan nomor kartu lama ke nomor baru untuk migrasi progres.
