#!/bin/sh
# assemble: 3 rendered shots + sound + titles -> reel.mp4 (1080x1920, 24 fps)
set -e;cd "$(dirname "$0")";W=${1:-720}
for s in A B C; do for f in cache/$s$W/*.png; do echo "file '$f'"; echo "duration 0.0416667"; done; done > list.tmp
ffmpeg -y -loglevel error -f concat -safe 0 -r 24 -i list.tmp -loop 1 -framerate 24 -i cache/hook.png -loop 1 -framerate 24 -i cache/name.png -loop 1 -framerate 24 -i cache/sub.png -loop 1 -framerate 24 -i cache/note.png -i audio.wav -filter_complex "
[0:v]settb=1/24,setpts=N,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5:5:5:0,format=gbrp,noise=alls=3:allf=t[v];
[1:v]format=rgba,fade=out:st=2.1:d=0.35:alpha=1[h];
[2:v]format=rgba,fade=in:st=6.6:d=0.5:alpha=1[n];[3:v]format=rgba,fade=in:st=7.0:d=0.5:alpha=1[s];[4:v]format=rgba,fade=in:st=7.4:d=0.5:alpha=1[o];
[v][h]overlay=format=auto:enable='lt(t,2.5)'[a];[a][n]overlay=format=auto:enable='gte(t,6.6)'[b];[b][s]overlay=format=auto:enable='gte(t,7)'[c];[c][o]overlay=format=auto:enable='gte(t,7.4)',scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]" \
 -map "[out]" -map 5:a -t 9 -r 24 -c:v libx264 -crf 17 -preset medium -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart reel.mp4
rm list.tmp
