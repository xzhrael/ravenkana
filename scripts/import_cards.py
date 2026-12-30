"""Import the six flashcard exports: python scripts/import_cards.py <folder>."""
import json
import re
import sys
from pathlib import Path
from build_data import read_groups
from kanji import CORE_SIZE, merge_kanji

root = Path(__file__).resolve().parents[1] / "data"
source = Path(sys.argv[1])


def cards(filename, count):
    rows = json.loads((source / (filename + ".json")).read_text(encoding="utf-8-sig"))["cards"]
    if len(rows) != count:
        raise ValueError(f"{filename}: expected {count} cards; check chapter boundaries")
    return [(row["front"].strip(), row["back"].strip()) for row in rows]


def write(name, groups, first=1):
    lines = []
    for n, group in enumerate(groups, first):
        lines.append(f"@{n}")
        for fields in group:
            if not fields[0] or not fields[2] or any(re.search(r"[|\n\r]", s) for s in fields):
                raise ValueError(fields)
            lines.append("|".join(fields).rstrip("|"))
    (root / (name + ".txt")).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(name, sum(map(len, groups)), [len(g) for g in groups])


# Zero-based offsets of the first entry of each chapter in these specific exports.
starts = {
    1: [0,35,86,128,190,246,300,350,409,464,516,578,629,670,716,745,800,839,869,900,930,980,1010,1043,1065,1084],
    26: [0,45,87,140,189,236,271,326,381,430,472,510,561,614,665,721,779,827,850,894,921,952,985,1007,1037,1056],
}
corrections = {
    1: {15:"ぎんこういん",17:"けんきゅうしゃ",136:"ゆうびんきょく",181:"［どうも］ありがとうございました",
        220:"～がつ",221:"なんがつ",298:"おおさかじょうこうえん",342:"［～は］いかがですか",
        402:"もういっぱいいかがですか",438:"ごしゅじん",
        572:"いってらっしゃい",573:"いってきます",645:"しやくしょ",830:"に、さんにち",831:"に、さん～",
        995:"ダイニングキッチン"},
    26: {149:"つきます",154:"かかります",404:"おきゃく［さん］",421:"よんぶんのいち",
         560:"いっぴきもいません",601:"ごねんせい",602:"にています",603:"せいかく",
         694:"［～］びん",876:"ディーブイディー",903:"ひゃくとおばん",
         904:"ひゃくじゅうきゅうばん",953:"もえます［ごみが～］",1032:"アイピーエスさいぼう"},
}
spellings = {149:"付きます",154:"掛かります",421:"４分の１",601:"５年生",876:"DVD",
             903:"１１０番",904:"１１９番",1032:"iPS細胞"}
romaji = {
    "おなまえは？":"onamae wa?", "こちらは":"kochira wa", "からきました":"kara kimashita",
    "［～は］いかがですか":"[~ wa] ikaga desu ka", "［～は］ちょっと":"[~ wa] chotto",
    "しんごうをみぎへまがってください":"shingou o migi e magatte kudasai", "では":"de wa",
    "ははのひ":"haha no hi", "どうもありがとうございます":"doumo arigatou gozaimasu",
    "［どうも］ありがとうございました":"[doumo] arigatou gozaimashita",
    "これからおせわになります":"kore kara osewa ni narimasu", "こちらこそよろしく":"kochira koso yoroshiku",
    "にほんのせいかつになれましたか":"nihon no seikatsu ni naremashita ka",
    "おなかがいっぱいです":"onaka ga ippai desu", "えっ":"e!", "じつは":"jitsu wa",
    "それはいけませんね":"sore wa ikemasen ne", "いまでは":"ima de wa",
    "［はを］みがきます":"[ha o] migakimasu", "いっぴきもいません":"ippiki mo imasen",
    "おげんきでいらっしゃいますか":"ogenki de irasshaimasu ka",
    "ほんのきもちです":"hon no kimochi desu", "そうですか":"sou desu ka",
    "しつれいですが":"shitsurei desu ga", "どうぞよろしく":"douzo yoroshiku",
    "［～を］みせてください":"[~ o] misete kudasai", "［～を］ください":"[~ o] kudasai",
    "おといあわせのばんごう":"otoiawase no bangou", "なんですか":"nan desu ka",
    "おげんきですか":"ogenki desu ka", "いいですね":"ii desu ne",
    "どうぞおあがりください":"douzo oagari kudasai", "もういっぱいいかがですか":"mou ippai ikaga desu ka",
    "またいらっしゃってください":"mata irasshatte kudasai", "いっしょにいかがですか":"issho ni ikaga desu ka",
    "そろそろしつれいします":"sorosoro shitsurei shimasu", "いい［お］てんきですね。":"ii [o]tenki desu ne.",
    "のどがかわきました":"nodo ga kawakimashita", "おなかがすきました":"onaka ga sukimashita",
    "［ちょっと］おねがいがあるんですが":"[chotto] onegai ga arun desu ga",
    "どういうふうになさいますか":"dou iu fuu ni nasaimasu ka",
    "つかっていらっしゃるんですね":"tsukatte irassharun desu ne",
    "します［おと・こえが～］［あじが～］［においが～］":"shimasu [oto / koe ga ~] [aji ga ~] [nioi ga ~]",
}
minna_meanings = {
    "～くん":"Sapaan setelah nama, biasanya untuk anak laki-laki",
    "おなまえは？":"Siapa nama Anda?", "［どうも］すみません":"Maaf / terima kasih atas bantuannya",
    "ごちそうさま［でした］":"Terima kasih atas hidangannya (sesudah makan)",
    "もえるごみ":"sampah yang bisa dibakar", "ちゅうしゃいはん":"pelanggaran parkir",
    "おくじょう":"atap datar, teras di atap", "せきゆ":"minyak bumi", "～せいき":"abad ke-",
    "どういうふうになさいますか":"Ingin model seperti apa? (sopan)",
    "たのしみにしています":"menanti dengan senang hati", "はつおん":"pelafalan",
    "いない":"dalam jangka waktu", "たのしみます":"menikmati",
    "おやこどんぶり":"Nasi dengan ayam dan telur (oyakodon)",
}
vocabulary_fixes = {
    102: ("～分", "～ふん、ぷん menit"),
    227: ("お兄さん", "おにいさん kakak laki-laki (orang lain)"),
    229: ("お姉さん", "おねえさん kakak perempuan (orang lain)"),
    403: ("勤めます", "つとめます bekerja"),
    512: ("豚肉", "ぶたにく daging babi"),
    573: ("急に", "きゅうに tiba-tiba"),
}
jft_meanings = {
    "禁止":"larangan", "交通":"transportasi, lalu lintas", "七":"tujuh", "万":"sepuluh ribu",
    "外国":"negara asing, luar negeri", "水道":"air ledeng", "神社":"kuil Shinto",
    "入ります":"masuk", "窓口":"loket", "引く":"menarik", "映画":"film", "船":"kapal",
    "調理方法":"cara memasak", "道具":"alat, perkakas", "理由":"alasan",
    "調べる":"memeriksa, mencari tahu", "苦労する":"mengalami kesulitan, bersusah payah",
    "コピー機":"mesin fotokopi", "別に":"tidak terlalu, tidak ada yang istimewa",
    "薬":"obat", "森":"hutan", "自転車":"sepeda", "禁煙":"dilarang merokok",
    "焼く":"memanggang, membakar", "申し込む":"mendaftar, mengajukan permohonan",
    "商品":"produk, barang dagangan", "消費税":"pajak konsumsi", "軽い":"ringan",
    "～点":"~ poin, nilai", "必要（な）":"perlu, dibutuhkan", "捨てる":"membuang",
    "燃える":"terbakar", "増える":"bertambah", "卒業する":"lulus", "昨日":"kemarin",
    "生活":"kehidupan sehari-hari", "掃除機":"penyedot debu", "留学":"belajar di luar negeri",
    "以上":"atau lebih", "以下":"atau kurang", "海外":"luar negeri", "普通":"biasa, umum",
    "正月":"tahun baru", "着く":"tiba", "中止":"pembatalan, penghentian", "光る":"bersinar",
}


def kana(s):
    s = s.translate(str.maketrans("~〜[]「」()/", "～～［］［］（）／"))
    s = re.sub(r"\s+", "", s)
    return re.sub(r"(^|（|、|ねん)[ー－-]", r"\1～", s)


def key(s):
    s = re.sub(r"［[^］]*～[^］]*］", "", kana(s))
    return re.sub(r"[～。．［］（）、]", "", s).replace("ぺ", "ペ")


def minna(first):
    bounds = starts[first]
    rows = cards(f"Kotoba-Bab-{first}---{first+24}", bounds[-1])
    groups = []
    for ch, (a, b) in enumerate(zip(bounds, bounds[1:]), first):
        used = set()
        if first == 1:
            for word in book[ch-1]:
                used.add(key(word[0]))
                used.update(key(part) for part in re.split("[／（）]", word[0]) if part)
            used.update({9:{"ざんねんですね"},12:{"おまつり"},17:{"ほけんしょう"},
                         19:{"とまります"},25:{"いくら"}}.get(ch, set()))
        group = []
        for i in range(a, b):
            front, meaning = rows[i]
            reading = kana(corrections[first].get(i, front))
            if first == 1 and (key(reading) in used or i in (716,717,718)):
                continue
            used.add(key(reading))
            meaning = minna_meanings.get(reading, meaning)
            group.append((reading, spellings.get(i, "") if first == 26 else "", meaning, romaji.get(reading,"")))
        groups.append(group)
    return groups


def sets(rows, kanji=False):
    result = []
    for i, (face, back) in enumerate(rows):
        if kanji:
            if i == 132:
                back = "いりぐち (pintu masuk)"
            if i == 177:
                face, back = "旅館", "りょかん (rumah penginapan model Jepang)"
            back = back.replace("（な)", "（な）").replace("（な(", "（な）(")
            reading, meaning = back.replace("とる mengambil)", "とる (mengambil)").split("(", 1)
            if meaning.endswith(")"):
                meaning = meaning[:-1]
            meaning = {46:"~ atau lebih",210:"~ orang (jumlah)",211:"orang dari ~ (asal)",
                       299:"gerbang",527:"Tokyo"}.get(i,meaning)
        else:
            face, back = vocabulary_fixes.get(i, (face, back))
            face = {243:"牛乳",519:"漢字"}.get(i,face)
            if i == 347:
                back = "はくぶつかん museum"
            if i == 58:
                back = "にほん Jepang"
            if i == 387:
                back = "サッカーじょう lapangan sepak bola"
            if i == 425:
                back = "～かん（じんせいかん） pandangan~ (pandangan hidup)"
            reading, meaning = back.split(maxsplit=1)
        meaning = jft_meanings.get(face,meaning)
        result.append((kana(reading), kana(face), meaning.strip()))
    return [result[i:i+20] for i in range(0, len(result), 20)]


book = read_groups(root / "words.txt")
write("supplement", minna(1))
write("mnn2", minna(26), 26)
write("jft", sets(cards("Flashcards-DTA-JFT-Basic-A2-1-200", 200)
                  + cards("DTA-JFT-Basic-A2-201-400", 200)
                  + cards("DTA-JFT-Basic-A2-401---613", 213)))
export = sets(cards("Kanji-JFT-Lengkap-(JFT-Basic-A2)", 656), True)
core = [line.split("|") for line in (root / "kanji.txt").read_text(encoding="utf-8").splitlines()
        if line and not line.startswith(("@", "#"))][:CORE_SIZE]
merge_kanji(core, [row for group in export for row in group])
