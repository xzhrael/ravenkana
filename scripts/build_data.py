import json,sys
from pathlib import Path
base = dict(zip("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ",
 "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa o n ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po".split()))
dig={}
for k in "きしちにひみりぎじびぴ":
    r=base[k]; stem=r[:-1]
    for s,v in zip("ゃゅょ","auo"):
        dig[k+s]=stem+v if r in("shi","chi","ji") else stem+"y"+v
dig.update({"ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo","てぃ":"ti","でぃ":"di","しぇ":"she","ちぇ":"che","じぇ":"je","うぃ":"wi","うぇ":"we"})
punct={"～":"~","（":" (","）":")","［":"[","］":"]","／":" / ","、":", ","。":".","？":"?","．":".","・":" / "}
def hira(s): return "".join(chr(ord(c)-96) if "ァ"<=c<="ヶ" else c for c in s)
def romaji(s):
    s=hira(s); out=""; i=0; dbl=False
    while i<len(s):
        two=s[i:i+2]; c=s[i]
        if c=="っ": dbl=True; i+=1; continue
        if two in dig: r=dig[two]; i+=2
        elif c in base: r=base[c]; i+=1
        elif c=="ー":
            r=out[-1] if out and out[-1] in "aiueo" else "~"; i+=1
        elif c in punct: r=punct[c]; i+=1
        else: sys.exit("unknown %r in %s"%(c,s))
        if dbl: r=("t" if r.startswith("ch") else r[0])+r; dbl=False
        if c=="ん" and i<len(s) and s[i] in "あいうえおやゆよ": r="n'"
        out+=r
    return out.strip().replace("  "," ")
def read_groups(path, first=1):
    groups=[]
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"): continue
        if line.startswith("@"):
            if int(line[1:]) != first+len(groups):
                raise ValueError(f"{path}: unexpected group {line}")
            groups.append([])
            continue
        kana,kanji,arti,ro,orig=(line.split("|")+[""]*5)[:5]
        e=[kana,kanji if kanji!=kana else "",ro or romaji(kana),arti]
        if orig: e.append(orig)
        groups[-1].append(e)
    return groups

extra = {"supplement":1, "mnn2":26, "jft":1, "kanji":1}
expected=[21,36,28,40,41,41,39,43,40,41,43,43,40,40,22,48,31,28,30,29,36,20,29,18,17]

def read_booklet(path):
    book=read_groups(path)
    got=list(map(len,book))
    if got!=expected: raise ValueError(f"word count differs: {got}")
    return book

if __name__ == "__main__":
    book=read_booklet(sys.argv[1])
    print("counts ok, total",sum(got),"fixed",sum(len(e)==5 for c in book for e in c))
    Path(sys.argv[2]).write_text(json.dumps(book,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
