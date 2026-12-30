# GLOSSARY

## Produk
| Istilah | Arti |
|---|---|
| Kotoba (言葉) | Kosakata |
| Kana | Hiragana dan katakana |
| Kanji | Aksara serapan Tionghoa |
| Romaji | Bunyi Jepang dalam huruf Latin (dibuat otomatis, long vowel ditulis ganda: `ou`, `uu`) |
| Arti | Terjemahan Indonesia |
| Bab / Chapter / 課 | MNN I: 1–25. MNN II: 26–50 |
| Set | Kelompok hingga 20 kartu. Kosakata JFT mengikuti ekspor, Kanji mengikuti PDF lalu kartu tambahan. Nomor dimulai dari 1 di tiap koleksi |
| Booklet | PDF sumber: "Minna no Nihongo I Daftar Kosakata" |
| Study (hafalan) | Mode urut, satu bab |
| Practice (latihan) | Mode acak, bisa banyak bab |
| Got it / Again | Hafal / ulangi (muncul lagi beberapa kartu kemudian) |
| よくできました | Cap "bagus sekali" di layar selesai |

## Kode
| Istilah | Arti |
|---|---|
| `library[source][ch].words[i]` | `[kana, kanji, romaji, arti]`. `ch` nomor bab/set, `i` indeks mulai dari 0. Teks booklet sebelum koreksi hanya disimpan di data sumber. |
| `source` | Koleksi aktif: `mnn1`, `mnn2`, `jft`, `kanji` |
| `view` | Layar aktif: `library` atau `session`. `mode` memilih Study atau Practice |
| `S` | State sesi: `mode`, `list`, `i` (study), `done`/`missed` (practice) |
| session | Layar kartu |
| stage | Area tumpukan kartu |
| ghost | Kartu bayangan di belakang |
| ring rear / front / thread | Dua sisi ring dan bagian yang terlihat di atas kartu bergerak |
| `swap()` | Animasi ganti kartu |
| `blank` | Sisi kertas polos saat kartu membelakangi layar |
| clip / sprite | Potongan suara / satu MP3 per kelompok dan kecepatan. Tambahan MNN I memakai MP3 terpisah di `audio/supplement/` |
| `ch` / `sl` | File audio normal / pelan |

## Format `data/words.txt`
`kana|kanji|arti|romaji-manual|teks-asli-booklet`

- `@5` = mulai Bab 5.
- Kolom kosong boleh dihilangkan dari belakang.
- Kolom ke-5 diisi hanya jika booklet salah dan sudah dikoreksi.
- `［ ］` opsional/konteks, `～` tempat kata lain, `／` alternatif.
