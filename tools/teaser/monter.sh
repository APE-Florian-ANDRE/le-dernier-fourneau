#!/bin/sh
# Assemble l'image et le son du tournage : sh tools/teaser/monter.sh <dossier> [nom]
set -e
D="${1:-teaser}"; N="${2:-final}"; OUT="$D/le-dernier-fourneau-teaser.mp4"
RAW="-f f32le -ar 48000 -ac 2 -i $N-son.f32"
cd "$D"
LEN=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$N-image.mp4")
# Le village et le titre sont calmes dans le jeu ; en vidéo, on les rapproche des combats, en pente douce.
# ON : fin de l'accroche ; IN : retour des combats ; BACK : fin des combats.
UP=${UP:-9}; ON=${ON:-2.3}; IN=${IN:-23}; BACK=${BACK:-60.1}
RIDE="volume='pow(10,$UP/20*(clip((t-$ON)/0.5,0,1)-clip((t-$IN)/2.5,0,1)+clip((t-$BACK)/1.5,0,1)))':eval=frame,afade=t=out:st=$(awk "BEGIN {print $LEN - 1.6}"):d=1.6"
LU=$(ffmpeg -hide_banner -nostats $RAW -af "$RIDE,ebur128" -f null - 2>&1 | awk '/I:/ {v=$2} END {print v}')
GAIN=$(awk "BEGIN {print -14 - ($LU)}")
# Niveau habituel des vidéos en ligne, sans dépasser la crête.
ffmpeg -y -loglevel error -i "$N-image.mp4" $RAW \
  -af "$RIDE,volume=${GAIN}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=80:level=false,aresample=48000" \
  -c:v libx264 -preset medium -crf 23 -maxrate 14M -bufsize 28M -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 256k -shortest -movflags +faststart le-dernier-fourneau-teaser.mp4
echo "$OUT (gain ${GAIN} dB)"
