"""Compile the practice material into independent, immutable question records."""
from collections import Counter
import re
from listening import lines, listening

MODES = {"bunpou":100, "choukai":60, "dokkai":60, "sakubun":40}
TOPICS = ["Kaimono","Koutsuu","Shigoto","Kenkou","Yakusoku"]


def actions():
    endings = {
        "く":("き","いて"),"す":("し","して"),"ぶ":("び","んで"),"む":("み","んで"),
        "う":("い","って"),"つ":("ち","って"),"る5":("り","って"),"る":("","て"),
        "する":("し","して")
    }
    for line in lines("actions"):
        ja,kana,end,meaning,english=line.split("|")
        stem,te=endings[end]
        if end=="する":
            ja,kana=ja[:-1],kana[:-1]
        yield ja,kana,meaning,english,stem,te,te[:-1]+("だ" if te.endswith("で") else "た"),end if end=="する" else end[0]


def grammar():
    for i,(ja,kana,meaning,_,stem,te,past,dic) in enumerate(actions()):
        when=["今","ここで","先に","もう一度","そろそろ"][i%5]
        contexts=[
            ("permission",f"{when}~[{te}]もいいですか。","ええ、どうぞ。",dic,past,"Use the て form before もいいですか to ask permission.",f"Bolehkah saya {meaning} {['sekarang','di sini','lebih dulu','sekali lagi','sekarang'][i%5]}? / Ya, silakan."),
            ("offer",f"私が~[{stem}ましょう]か。","はい、お願いします。",te+"ください",dic+"たい","Use the verb stem with ましょうか to offer help.",f"Bagaimana kalau saya yang {meaning}? / Ya, tolong."),
            ("request",f"すみません、~[{te}]ください。","はい、分かりました。",dic,past,"A polite request uses the て form followed by ください.",f"Permisi, tolong {meaning}. / Baik, saya mengerti."),
            ("invitation",f"一緒に~[{stem}ません]か。","いいですね。そうしましょう。",dic+"です",past+"です","Attach ませんか to the verb stem to invite someone.",f"Mau {meaning} bersama? / Boleh, ayo."),
            ("wish",f"今日は~[{stem}たい]ですか。","はい、できれば。",dic+"たい",te+"たい","Attach たい to the verb stem to express a wish.",f"Apakah hari ini kamu ingin {meaning}? / Ya, kalau bisa."),
            ("before",f"~[{dic}]前に、何をしますか。","まず、先生に聞きます。",te,stem+"ます","Use the dictionary form before 前に. The second action happens first.",f"Apa yang kamu lakukan sebelum {meaning}? / Saya bertanya kepada guru dulu."),
            ("after",f"~[{past}]後で、どうしますか。","すぐに戻ります。",dic,te,"Put the plain past form before 後で to describe what happens next.",f"Apa yang kamu lakukan setelah {meaning}? / Saya langsung kembali."),
            ("sequence",f"~{te}[から]、帰りますか。","はい、そのつもりです。","まで","より","Connect two actions with the て form and から. The first action must happen first.",f"Kamu akan pulang setelah {meaning}? / Ya, begitu rencananya."),
            ("plan",f"明日、~[{dic}]予定ですか。","いいえ、来週です。",te,stem+"ます","Use the dictionary form before 予定 for a planned action.",f"Apa kamu berencana {meaning} besok? / Tidak, minggu depan."),
            ("advice",f"今、~[{past}]ほうがいいですか。","もう少し待ちましょう。",te,stem+"ます","Use the plain past form with ほうがいい to ask about a recommended action.",f"Sebaiknya saya {meaning} sekarang? / Mari tunggu sebentar lagi."),
        ]
        if i%3!=0 or i in (33,37,42):
            contexts[1]=("time",f"何時[に]~{stem}ますか。","九時半です。","を","が","Use に after a clock time. 何時に asks at what time something happens.",f"Pukul berapa kamu akan {meaning}? / Pukul setengah sepuluh.")
        if i%4!=1 or i in (13,21,33,37):
            contexts[3]=("past",f"昨日、~{stem}[ました]か。","はい、昨日の午後です。","ます","ません","昨日 means yesterday. Use the past ending ました for a completed action.",f"Apakah kemarin kamu sudah {meaning}? / Ya, kemarin siang.")
        if i%3!=1 or i in (31,34,37):
            contexts[4]=("who",f"だれ[が]~{stem}ますか。","私です。","を","に","The person doing the action is the subject. Ask who with だれが.",f"Siapa yang akan {meaning}? / Saya.")
        if i%2:
            contexts[5]=("deadline",f"いつ[までに]~{stem}ますか。","明日の朝までにお願いします。","よりも","だけで","Use までに to set a deadline. The action can happen earlier.",f"Paling lambat kapan saya harus {meaning}? / Tolong paling lambat besok pagi.")
            contexts[6]=("experience",f"ここで~[{past}]ことがありますか。","はい、一度あります。",te,stem+"ます","The plain past form before ことがあります describes a past experience.",f"Pernahkah kamu {meaning} di sini? / Ya, pernah sekali.")
            contexts[8]=("intention",f"いつ~[{dic}]つもりですか。","今日の午後です。",te,stem+"ます","Use the dictionary form before つもり to express an intention.",f"Kapan kamu berniat {meaning}? / Nanti siang.")
        if i%3==2:
            contexts[9]=("explanation",f"どうして今~[{dic}]んですか。","あとで時間がないからです。",te,stem+"ます","Use the plain form before んですか when asking for an explanation.",f"Mengapa kamu {meaning} sekarang? / Karena nanti tidak ada waktu.")
        sounds="もう一度:もういちど 一緒:いっしょ 今日:きょう 明日:あした 私:わたし 今:いま 前:まえ 後:あと 何:なに 先に:さきに 先生:せんせい 聞:き 分:わ 戻:もど 帰:かえ 予定:よてい 来週:らいしゅう 少:すこ 待:ま 願:ねが"
        for k,(skill,a,b,x,y,reason,translation) in enumerate(contexts):
            reading = re.sub(r"[\[\]]","",a)+"／ "+b
            for pair in ("何時:なんじ 九時半:くじはん 昨日:きのう 午後:ごご 朝:あさ 一度:いちど 時間:じかん "+sounds).split():
                reading=reading.replace(*pair.split(":"))
            yield i//10,skill,[a.replace("~",ja),b,x+"/"+y,reason,translation,reading.replace("~",kana)],k>=5


def notices():
    old=lines("reading-writing")
    for i,row in enumerate(old):
        yield i//6,f"notice{i%6}",row.split("|")[:4],i%2==1
    days="月曜日 火曜日 水曜日 木曜日 金曜日 土曜日 日曜日".split()
    en="Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()
    for i,row in enumerate(lines("outings")):
        if i%10==9:
            continue
        e,_,_,place,where,item,what=row.split("|")
        t=i//10
        h=7+i%5
        d=i%7
        other=lines("outings")[t*10+(i+2)%10].split("|")
        third=lines("outings")[t*10+(i+5)%10].split("|")
        yield t,"time",[f"【{e}】{days[d]}の朝、{place}に集合。{h}時半に出発します。十五分前に来てください。","When should you arrive?",f"{h}:15/{h}:30/{h}:45",f"十五分前 means 15 minutes before departure. Subtract 15 minutes from {h}:30."],True
        yield t,"place",[f"{e}の連絡です。集合場所は{other[3]}ではなく、{place}です。帰りは{third[3]}で解散します。","Where will the group meet?",f"{where}/{other[4]}/{third[4]}",f"ではなく rules out {other[3]}. 解散 tells you where the group splits up."],True
        yield t,"day",[f"{e}のお知らせ：{days[d]}はお休みです。次の日の午前中に来てください。午後は予約が必要です。","Which morning should visitors come?",f"{en[(d+1)%7]}/{en[d]}/{en[(d+2)%7]}",f"次の日 refers to the day after {en[d]}. 午前中 means in the morning."],True
        yield t,"lost",[f"忘れ物：{place}で{item}を見つけました。受付で預かっています。取りに来てください。","What did someone leave behind?",f"{what}/{other[6]}/{third[6]}",f"The object before を見つけました is the item found. 受付 is the pickup point."],False
        yield t,"order",[f"明日の{e}について。まず{place}に行きます。次に{other[3]}で休みます。最後に{third[3]}に行きます。","Where is the second stop?",f"{other[4]}/{where}/{third[4]}",f"Follow the order: まず (first), 次に (next), 最後に (last). The break is at {other[3]}."],False
        fee=(i%8+2)*100
        yield t,"cost",[f"{e}の交通費：大人は一人{fee}円、子どもは半額です。五歳までの子どもは無料です。","How much is the fare for one eight-year-old?",f"{fee//2} yen/{fee} yen/Free",f"半額 means half of {fee} yen. Only children aged five or younger travel free."],False


def writing():
    for i,row in enumerate(lines("reading-writing")):
        yield i//6,f"task{i%6}",row.split("|")[4:],i%2==1
    for i,(ja,_,_,eng,stem,te,past,dic) in enumerate(actions()):
        t=i//10
        if i%2:
            yield t,"request",[f"Write a short request about {eng}. Thank the reader for helping.",f"{ja}{te}ください。ありがとうございます。","A clear request/A thank you"],False
        else:
            yield t,"permission",[f"Ask permission for {eng} now. Say you will be quick.",f"今、{ja}{te}もいいですか。すぐに終わります。","A request for permission/A promise to be quick"],False
        yield t,"finished",[f"Tell a friend you have finished {eng}. Ask what to do next.",f"もう{ja}{stem}ました。次は何をしますか。","A completed action/A question about the next step"],i%10>=7
        if i%2:
            yield t,"advice",[f"Ask for advice about {eng} now. Explain that you have little time.",f"時間があまりありません。今、{ja}{past}ほうがいいですか。","Time pressure/A question asking for advice"],True
        else:
            yield t,"sequence",[f"Explain that you will call after {eng}. Ask the other person to wait a little.",f"{ja}{te}から電話します。少し待ってください。","The order of actions/A request to wait"],True
        if i%10<4:
            yield t,"plan",[f"Your plan for tomorrow involves {eng}. Explain that you cannot do it today because you are busy.",f"明日、{ja}{dic}予定です。今日は忙しくて、できません。","Tomorrow’s plan/Why today is difficult"],True


def assign_routes(group):
    # Prefer practical requests and decisions for JFT, language forms and inference for JLPT.
    practical={"permission","request","offer","advice","deadline","transport","place","lost","cost","item"}
    language={"past","before","experience","intention","explanation","who","order","sequence","day","plan","finished"}
    for level in ("N4","N5"):
        pool=[r for r in group if r["level"]==level]
        for r in pool:
            r["route"]="shared"
        for route,preferred in (("jft",practical),("jlpt",language)):
            counts=Counter()
            for _ in range(len(group)*15//100):
                def priority(r):
                    skill=r["skill"]
                    return (counts[skill]+(0 if skill in preferred else 2),r["id"])
                chosen=min(pool,key=priority)
                chosen["route"]=route
                counts[chosen["skill"]]+=1
                pool.remove(chosen)


def compile_bank():
    result={}
    for mode,source in [("bunpou",grammar()),("dokkai",notices()),("sakubun",writing()),
                        ("choukai",((t,s,data, s in ("date","person","transport") or s in ("original1","original3","original5")) for t,s,data in listening()))]:
        records=[]
        for i,(topic,skill,data,advanced) in enumerate(source):
            level="N4" if advanced else "N5"
            if mode=="bunpou":
                scene=i//10
            elif i<30:
                scene=f"original{i}"
            elif mode=="sakubun":
                scene=next(j for j,line in enumerate(lines("actions")) if line.split("|")[4] in data[0])
            else:
                scene=(i-30)//6
            records.append(dict(id=i,topic=topic,scene=str(scene),skill=skill,level=level,data=data))
        size=MODES[mode]
        assert len(records)==size*5 and len({r["data"][0] for r in records})==len(records),mode
        for t in range(5):
            group=[r for r in records if r["topic"]==t]
            assert len(group)==size
            assign_routes(group)
            for level in ("N5","N4"):
                assert sum(r["level"]==level and r["route"]!="jft" for r in group)==size*35//100
        for r in records:
            data=r["data"]
            assert all(data)
            if mode in ("bunpou","choukai"):
                assert len(data[-1].split("／ "))==2 and not re.search("[一-龯]",data[-1])
                assert len(data[4 if mode=="bunpou" else 2].split(" / "))==2
            if mode=="sakubun": continue
            choices=data[4 if mode=="choukai" else 2].split("/")
            if mode=="bunpou": choices.append(re.search(r"\[(.*?)\]",data[0])[1])
            assert len(set(choices))==len(choices)==3,(mode,r)
        result[mode]=records
    return result


if __name__=="__main__":
    bank=compile_bank()
    for mode,items in bank.items():
        print(mode,len(items))
