# Voice cast rendered with VOICEVOX CORE. usage: python voice.py <vvDir> <outDir> <json>
import sys, io, json, wave, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
VV,OUT,JS=sys.argv[1:4]; SR=24000; rng=np.random.default_rng(3)
syn=Synthesizer(Onnxruntime.load_once(filename=VV+'/ort/voicevox_onnxruntime-osx-arm64-1.17.3/lib/libvoicevox_onnxruntime.1.17.3.dylib'), OpenJtalk(VV+'/dic/open_jtalk_dic_utf_8-1.11'))
for n in (15,4,12,2):
    with VoiceModelFile.open(f'{VV}/{n}.vvm') as m: syn.load_voice_model(m)
GO,NA,DR,AK,AK2,BA=81,52,53,16,18,82
# id: speaker, japanese, english, options (sp speed, up semitone-ish pitch, it intonation, last stretch of final vowel, st [(mora index, factor)], echo)
L={
 'n1':(NA,'宇宙の彼方、暗黒星雲から、ゾルダ帝国の侵略が始まった！','From beyond the stars, the Zolda Empire of the Dark Nebula has begun its invasion!',dict(sp=1.12)),
 'n2':(NA,'平和な街に、星獣メカ、ザンギロスが襲いかかる！','The star-beast ZANGIROS falls upon a peaceful city!',dict(sp=1.12)),
 'title':(GO,'死神の鎌！ザンギロス、襲来！','"Scythe of the Reaper! Zangiros Attacks!"',dict(up=.06,it=1.25,echo=.25)),
 'd1':(DR,'剛くん、星獣メカが現れた！バイバーファイブ、発進だ！','Go! A star-beast is attacking the city! Launch Vyber Five!',dict(sp=1.15,it=1.3)),
 'g1':(GO,'わかりました、博士！行くぞぉ！','Leave it to me, Doctor! Here I go!',dict(sp=1.12,up=.08,it=1.3,last=1.7)),
 'suit':(GO,'スーツ、オーン！','SUIT ON!!',dict(up=.16,it=1.3,last=3.4,echo=.4)),
 'g3':(GO,'スパークファルコン、発進！','Spark Falcon, launch!!',dict(up=.12,it=1.35,last=2.6,echo=.2)),
 'a1':(AK,'剛さん、気をつけて！','Be careful, Go!',dict(it=1.25)),
 'd3':(DR,'バイバーファイブ、浮上完了！合体だ、剛くん！','Vyber Five has surfaced! Dock with it, Go!',dict(sp=1.15,it=1.3)),
 'spark':(GO,'スパーク、オーン！','SPARK ON!!',dict(up=.18,it=1.35,last=4.2,echo=.45)),
 'g5':(GO,'ファイブリアクター、全開！','Five reactors, full power!!',dict(up=.12,it=1.3,last=2.2,echo=.2)),
 'vyber':(GO,'バイバー、ファーイブ！','VYBER FIVE!!!',dict(sp=.94,up=.18,it=1.35,last=3.4,echo=.5)),
 'b1':(BA,'ふはははは！来たな、バイバーファイブ！今日が貴様の、最後だ！','Bwa-ha-ha! So you came, Vyber Five! Today is your last!',dict(up=-.22,it=1.35,dn=.9)),
 'g7':(GO,'これ以上、街は壊させないぞ！','I won\'t let you wreck this city any more!',dict(sp=1.08,up=.08,it=1.3,last=1.8)),
 'w1':(GO,'バイバー、ナックル！','VYBER KNUCKLE!!',dict(up=.17,it=1.4,last=4.2,echo=.5)),
 'w2':(GO,'クレセント、カッター！','CRESCENT CUTTER!!',dict(up=.17,it=1.4,last=3.4,echo=.5)),
 'w3':(GO,'サンダー、ホーン！','THUNDER HORN!!',dict(up=.17,it=1.4,last=4.2,echo=.5)),
 'w4':(GO,'ソーラー、ブラスト！','SOLAR BLAST!!',dict(up=.17,it=1.4,last=4.2,echo=.5)),
 'w5a':(GO,'必殺！','Finishing move!',dict(up=.14,it=1.4,last=2.6,echo=.4)),
 'w5':(GO,'バイバー、ブイ、スラーッシュ！','VYBER V-SLASH!!!',dict(sp=.95,up=.2,it=1.45,last=4.6,echo=.6)),
 'guard':(GO,'負けるかぁ！','I won\'t lose!',dict(sp=1.15,up=.1,it=1.3,last=1.8)), 'dodge':(GO,'見えた！','I see it!',dict(sp=1.2,up=.08,it=1.2)), 'counter':(GO,'そこだ！','There!!',dict(sp=1.15,up=.12,it=1.3,last=2)),
 'hurt1':(GO,'うわあああっ！','Uwaaaagh!!',dict(up=.1,it=1.2,last=2)), 'hurt2':(GO,'ぐわあっ！','Gwaagh!',dict(sp=1.1,up=.08,it=1.2)),
 'g8':(GO,'やったか！','Did that do it?!',dict(sp=1.05,up=.04)),
 'b2':(BA,'愚か者め！その首は、ただの飾りだ！ザンギロスの、本当の顔を見よ！','Fool! That head was only an ornament! Behold the TRUE face of Zangiros!',dict(up=-.22,it=1.35,dn=.9)),
 'g9':(GO,'な、なにぃ！','Wh-WHAT?!',dict(sp=1.05,up=.1,it=1.3,last=2.4)),
 'a2':(AK2,'剛さん！立って！バイバーファイブ！','Go! Get up! Get up, Vyber Five!!',dict(sp=1.08,up=.05,it=1.35)),
 'd2':(DR,'剛くん！五つの炉心を、一つにするのだ！','Go! Unite the five reactors as ONE!',dict(sp=1.12,it=1.35)),
 'g10':(GO,'まだだ。まだ終わっちゃいない！俺の心が、燃えている限り！','Not yet... It\'s not over! Not while my heart still BURNS!',dict(up=.09,it=1.35,last=2.2,echo=.15)),
 'b3':(BA,'おのれ、バイバーファイブ！覚えておれぇ！','Curse you, Vyber Five! I shall not forget this!',dict(up=-.2,it=1.35,last=1.8,dn=.9)),
 'a3':(AK,'やったわ！剛さん！','He did it! Go!',dict(it=1.35)),
 'g12':(GO,'見たか！これが、バイバーの力だ！','See that?! THIS is the power of Vyber!',dict(up=.1,it=1.3,last=1.8,echo=.15)),
 'n3':(NA,'こうして、ザンギロスは倒れた。だが、ゾルダ帝国の野望は終わらない。戦え、剛！戦え、バイバーファイブ！','And so Zangiros fell. But the Zolda Empire\'s ambition burns on. Fight, Go! Fight, Vyber Five!',dict(sp=1.14,it=1.15)),
}
bp=lambda x,lo,hi: sosfilt(butter(2,[lo/(SR/2),hi/(SR/2)],'band',output='sos'),x)
def rev(x,w,pre=.09,d=1.5):
    if w<=0: return x
    ir=rng.normal(0,1,int(d*SR))*np.exp(-np.arange(int(d*SR))/SR*4/d); ir=bp(ir,350,3800); ir/=np.sqrt((ir**2).sum()); y=np.zeros(len(x)+len(ir)+int(pre*SR)*4); y[:len(x)]+=x
    wet=fftconvolve(x,ir); y[int(pre*SR):int(pre*SR)+len(wet)]+=wet*w*.55
    for k in (1,2,3): i=int(.155*SR)*k; e=x*(w*.55)**k*.8; y[i:i+len(e)]+=e[:len(y)-i]
    return y
meta={}
for k,(sid,ja,en,o) in L.items():
    q=syn.create_audio_query(ja,sid); q.speed_scale=o.get('sp',1.05); q.intonation_scale=o.get('it',1.1); q.pre_phoneme_length=.03; q.post_phoneme_length=.08; q.pitch_scale=o.get('up',0)*.75
    if 'last' in o: q.accent_phrases[-1].moras[-1].vowel_length*=o['last']
    if 'last' in o and len(q.accent_phrases[-1].moras)>1: q.accent_phrases[-1].moras[-2].vowel_length*=1+(o['last']-1)*.18
    w=wave.open(io.BytesIO(syn.synthesis(q,sid))); x=np.frombuffer(w.readframes(-1),np.int16)/32768
    if 'dn' in o: x=resample_poly(x,100,int(100*o['dn'])); s=1.0
    dry=len(x)/SR
    # broadcast chain: high-pass, presence, valve drive, levelling
    y=bp(x,110,7600)+bp(x,1500,4200)*.7; e=np.sqrt(np.convolve(y**2,np.ones(1200)/1200,'same'))+1e-4; y=y*(.12/(e+.035))**.55; y=np.tanh(y/np.abs(y).max()*(2.6 if sid==GO else 2.0)); 
    fl=[]; n=int(SR/12)
    for i in range(0,len(x),n): fl.append(float(np.sqrt((x[i:i+n]**2).mean())))
    m=max(fl); fl=[round(min(1,v/m*1.35),2) for v in fl]
    y=rev(y,o.get('echo',.06)); y=y/np.abs(y).max()*.92
    f=wave.open(f'{OUT}/v_{k}.wav','wb'); f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((y*32767).astype(np.int16).tobytes()); f.close()
    meta[k]=dict(ja=ja,en=en,d=round(dry,2),m=fl); print(k,round(dry,2),end='  ')
json.dump(meta,open(JS,'w'),ensure_ascii=False)
