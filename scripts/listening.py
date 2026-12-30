from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"


def lines(name):
    return (DATA / f"{name}.txt").read_text(encoding="utf8").splitlines()


def options(table, n):
    values = table.split()
    return [values[(n + k) % len(values)].split(":",3) for k in (0, 1, 3)]


def listening():
    glossary = dict(pair.split(":") for pair in "来週:らいしゅう 今週:こんしゅう 忙:いそが 電話:でんわ 行:い 雨:あめ 降:ふ 何時:なんじ 日:ひ 起:お 出:で 終:お 会:あ 前:まえ 待:ま 帰:かえ 何:なに 見:み 変:か 今度:こんど 迎:むか 来:き 駅:えき 歩:ある 使:つか 家:いえ 朝:あさ 飯:はん 食:た 合:あ 近:ちか 準備:じゅんび 取:と".split())
    glossary.update(dict(x.split(":") for x in "少:すこ 遠:とお 明日:あした 昨日:きのう 中止:ちゅうし 延期:えんき 変更:へんこう 時間:じかん 一緒:いっしょ 仕事:しごと 午前:ごぜん 午後:ごご 出発:しゅっぱつ 着:つ 遅:おく 乗:の 預:あず 忘:わす 貸:か 右:みぎ 左:ひだり 横:よこ 連絡:れんらく 結局:けっきょく 最初:さいしょ".split()))
    glossary.update({"人":"ひと","多":"おお","来ます":"きます","私":"わたし"})
    rows = []
    for i, (line, reading) in enumerate(zip(lines("dialogues"), lines("dialogue-readings"), strict=True)):
        a,b,_,_,meaning,q,answers = line.split("|")
        rows.append((i//6, f"original{i%6}", [a.replace("[","").replace("]",""),b,meaning,q,answers,reading]))
    for i, row in enumerate(lines("outings")):
        if i%10 == 9:
            continue
        event,kana,translation,*_ = row.split("|")
        def add(skill, a, b, first, second, question, choices):
            word,reading,idn,_ = choices[0]
            def pair(text):
                plain = text
                for kanji, sound in sorted(glossary.items(),key=lambda x:-len(x[0])):
                    plain = plain.replace(kanji, sound)
                return text.format(e=event,x=word), plain.format(e=kana,x=reading)
            ja,ka = pair(a)
            jb,kb = pair(b)
            meaning = first.format(e=translation,x=idn.replace("_"," "))+" / "+second.format(e=translation,x=idn.replace("_"," "))
            answers = "/".join(c[3].replace("_"," ") for c in choices)
            rows.append((i//10, skill, [ja,jb,meaning,question,answers,ka+"／ "+kb]))

        day = options("月曜日:げつようび:Senin:Monday 火曜日:かようび:Selasa:Tuesday 水曜日:すいようび:Rabu:Wednesday 木曜日:もくようび:Kamis:Thursday 金曜日:きんようび:Jumat:Friday 土曜日:どようび:Sabtu:Saturday 日曜日:にちようび:Minggu:Sunday", i*3)
        person = options("母:はは:ibu:Mother 父:ちち:ayah:Father 兄:あに:kakak_laki-laki:Older_brother 姉:あね:kakak_perempuan:Older_sister 友達:ともだち:teman:Friend 妹:いもうと:adik_perempuan:Younger_sister 弟:おとうと:adik_laki-laki:Younger_brother", i+2)
        travel = options("電車:でんしゃ:kereta:Train バス:バス:bus:Bus 地下鉄:ちかてつ:kereta_bawah_tanah:Subway タクシー:タクシー:taksi:Taxi 自転車:じてんしゃ:sepeda:Bicycle 車:くるま:mobil:Car", i*5+1)
        time = options("八時:はちじ:delapan:8:00 九時半:くじはん:setengah_sepuluh:9:30 十時:じゅうじ:sepuluh:10:00 十一時半:じゅういちじはん:setengah_dua_belas:11:30 七時半:しちじはん:setengah_delapan:7:30 六時:ろくじ:enam:6:00 八時半:はちじはん:setengah_sembilan:8:30",i*2+3)
        place = options("東口:ひがしぐち:pintu_timur:East_exit 西口:にしぐち:pintu_barat:West_exit 本屋:ほんや:toko_buku:Bookstore 銀行:ぎんこう:bank:Bank 郵便局:ゆうびんきょく:kantor_pos:Post_office コンビニ:コンビニ:minimarket:Convenience_store 時計台:とけいだい:menara_jam:Clock_tower",i+4)
        item = options("財布:さいふ:dompet:Wallet 携帯電話:けいたいでんわ:ponsel:Phone 鍵:かぎ:kunci:Keys かばん:かばん:tas:Bag 傘:かさ:payung:Umbrella 腕時計:うでどけい:jam_tangan:Watch",i+1)
        if i%3==2:
            add("date","明日の{e}は中止ですか。","いいえ、{x}に延期です。","Apa rencana {e} besok dibatalkan?","Tidak, ditunda sampai hari {x}.","When will the postponed activity take place?",day)
            add("person","{e}のあと、私が迎えに行きましょうか。","ありがとう。でも、{x}が来てくれます。","Setelah kamu {e}, mau saya jemput?","Terima kasih, tetapi {x} saya akan datang.","Who will actually pick the speaker up?",person)
            add("transport","{e}の日も、いつものように歩きますか。","時間がないので、{x}で行くつもりです。","Saat pergi untuk {e}, apakah kamu berjalan kaki seperti biasa?","Karena waktunya sempit, saya berencana naik {x}.","Which option replaces walking?",travel)
            add("time","{e}の前に、電話してもいいですか。","ええ。午前{x}なら、うちにいますよ。","Boleh saya menelepon sebelum kamu {e}?","Ya. Pukul {x} pagi saya ada di rumah.","What time works for the call?",time)
            add("place","{e}のあと、駅で会いましょうか。","そこは人が多いので、{x}の横にしませんか。","Setelah {e}, bagaimana kalau kita bertemu di stasiun?","Di sana ramai. Bagaimana kalau di samping {x}?","Which alternative does the second speaker suggest?",place)
            add("item","{e}のとき、これを預かってくれますか。","いいですよ。{x}ですね。","Saat saya {e}, boleh saya titip ini?","Boleh. Ini {x}, ya.","What is the speaker asking someone to look after?",item)
        elif i%3==1:
            add("date","{e}はいつですか。","来週の{x}です。今週は忙しいんです。","Kapan rencana {e}?","Hari {x} minggu depan. Minggu ini saya sibuk.","Which day next week is planned?",day)
            add("person","{e}のあと、だれに電話しますか。","まず、{x}に電話します。","Setelah {e}, siapa yang akan kamu telepon?","Saya akan menelepon {x} dulu.","Who gets the first call?",person)
            add("transport","{e}にどうやって行きますか。","少し遠いので、{x}で行きます。","Bagaimana kamu pergi untuk {e}?","Agak jauh, jadi saya naik {x}.","How will the speaker travel?",travel)
            add("time","{e}の日は何時に起きますか。","{x}に起きて、すぐに出かけます。","Pukul berapa kamu bangun pada hari kamu akan {e}?","Saya bangun pukul {x} lalu langsung berangkat.","When will the speaker get up?",time)
            add("place","{e}が終わったら、どこで会いますか。","{x}の前はどうですか。そこで待っています。","Setelah selesai {e}, kita bertemu di mana?","Bagaimana kalau di depan {x}? Saya tunggu di sana.","Which landmark is the meeting point?",place)
            add("item","{e}の帰りに、何かなくしたんですか。","はい。{x}が見つからないんです。","Apa kamu kehilangan sesuatu saat pulang setelah {e}?","Ya. Saya tidak bisa menemukan {x} saya.","What is missing?",item)
        else:
            add("date","{e}の日が変わりましたか。","はい。今度の{x}になりました。","Apa jadwal untuk {e} berubah?","Ya, jadi hari {x} mendatang.","What is the new day?",day)
            add("person","{e}の日、だれが迎えに来ますか。","{x}が駅まで来てくれます。","Saat kamu pergi untuk {e}, siapa yang menjemput?","Yang menjemput saya di stasiun adalah {x} saya.","Who will meet the speaker at the station?",person)
            add("transport","{e}のあと、歩いて帰りますか。","いいえ、帰りは{x}を使います。","Setelah {e}, apa kamu pulang berjalan kaki?","Tidak, saya pulang naik {x}.","How will the second speaker get home?",travel)
            add("time","{e}の日、何時に家を出ますか。","{x}です。その前に朝ご飯を食べます。","Pukul berapa kamu berangkat untuk {e}?","Pukul {x}. Sebelumnya saya sarapan.","When will the speaker leave home?",time)
            add("place","{e}に行く前に、どこで待ち合わせますか。","駅の近くの{x}の前にしましょう。","Sebelum pergi untuk {e}, kita bertemu di mana?","Di depan {x} dekat stasiun saja.","Where will they meet near the station?",place)
            add("item","{e}の準備はできましたか。","ちょっと待ってください。{x}を取ってきます。","Sudah siap untuk {e}?","Tunggu sebentar. Saya ambil {x} dulu.","What will the speaker go and get?",item)
    return rows
