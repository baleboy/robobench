#!/bin/zsh
# subset fonts to the glyphs the game actually uses
S=/private/tmp/claude-501/s/570482160830/scratchpad; cd ${0:a:h}/../game
python3 - <<'P'
import glob;t=''.join(open(f,encoding='utf8').read() for f in glob.glob('js/*.js')+['lines.json','index.html']);k=''.join(chr(c) for c in range(0x3041,0x30ff));open('/private/tmp/claude-501/s/570482160830/scratchpad/work/glyphs.txt','w').write(''.join(sorted(set(t+k+''.join(map(chr,range(32,127)))+'！？「」。、・ー…—'))))
P
for p in Dela:dela Mincho:mincho Anton:anton Barlow:barlow; do $S/tools/py/bin/pyftsubset $S/dl/${p%%:*}.ttf --text-file=$S/work/glyphs.txt --flavor=woff2 --output-file=fonts/${p##*:}.woff2 --layout-features='*' 2>/dev/null; done; ls -la fonts
