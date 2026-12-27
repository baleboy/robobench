#!/bin/sh
# encode.sh <wavDir> <outDir> : music gets a wrapped pre/post roll so loops stay seamless after AAC padding
set -e
python3 - "$1" <<'P'
import sys,wave,os
d=sys.argv[1]
for n in ('title','launch','crisis','battle','final'):
    w=wave.open(f'{d}/{n}.wav'); p=w.getparams(); fr=w.readframes(-1); w.close(); b=p.nchannels*p.sampwidth; k=int(.5*p.framerate)*b
    o=wave.open(f'{d}/loop_{n}.wav','wb'); o.setparams(p); o.writeframes(fr[-k:]+fr+fr[:k]); o.close(); print(n,len(fr)//b/p.framerate)
P
for f in "$1"/*.wav; do n=$(basename "$f" .wav); case $n in title|launch|crisis|battle|final) continue;; loop_*) o=m_${n#loop_}; r=128000;; ending|card|eyecatch) o=m_$n; r=112000;; v_*) o=$n; r=64000;; *) o=s_$n; r=64000;; esac; afconvert -f m4af -d aac -b $r "$f" "$2/$o.m4a"; done
