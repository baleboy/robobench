#!/bin/sh
# subset_fonts.sh <pyftsubset> <ttfDir> : keep Latin + every glyph used by the game source
cd "$(dirname "$0")/../game"; cat index.html js/*.js js/*/*.js assets/audio/voice.json 2>/dev/null > /tmp/_vy_txt.$$; for f in DelaGothicOne ReggaeOne RocknRollOne; do "$1" "$2/$f-Regular.ttf" --unicodes=U+0020-007E,U+00D7,U+2014,U+2026,U+2605,U+25B6,U+30A0-30FF,U+3041-3096,U+3001,U+3002,U+300C,U+300D,U+FF01 --text-file=/tmp/_vy_txt.$$ --flavor=woff2 --output-file=assets/fonts/$f.woff2 2>/dev/null; done; rm /tmp/_vy_txt.$$; ls -la assets/fonts
