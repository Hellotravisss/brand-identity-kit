#!/usr/bin/env python3
"""Encode a video as a looping GIF that fits an upload limit (Behance-style portfolio modules).

Tries the best settings first and steps down (fps, width, palette, dither) until the file fits.
Pattern-heavy loops (many small coloured shapes moving at once) are the expensive case: a 10 s
full-palette dithered GIF of one came out at 21 MB; 15 fps, 1000 px, 96 colours, no dither gave 7 MB
with no visible loss on flat brand colours.

Usage: gif_for_upload.py in.mp4 out.gif [--max-mb 8] [--width 1200]   (needs ffmpeg)
"""
import argparse, os, subprocess

LADDER = [  # (fps, width factor, colours, dither)
    (25, 1.0, 256, 'sierra2_4a'), (20, 1.0, 256, 'sierra2_4a'), (20, 1.0, 160, 'none'),
    (15, 1.0, 128, 'none'), (15, 0.84, 96, 'none'), (12, 0.84, 96, 'none'), (12, 0.7, 64, 'none'),
]


def encode(src, out, fps, width, colors, dither):
    vf = (f'fps={fps},scale={width}:-1:flags=lanczos,split[a][b];'
          f'[a]palettegen=max_colors={colors}:stats_mode=full[p];[b][p]paletteuse=dither={dither}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', vf, '-loop', '0', out], check=True)
    return os.path.getsize(out) / 1e6


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--max-mb', type=float, default=8.0); ap.add_argument('--width', type=int, default=1200)
    a = ap.parse_args()
    for fps, k, colors, dither in LADDER:
        w = int(a.width * k) // 2 * 2
        mb = encode(a.src, a.out, fps, w, colors, dither)
        print(f'{fps} fps  {w} px  {colors} colours  dither={dither}  ->  {mb:.1f} MB')
        if mb <= a.max_mb:
            return print('ok', a.out)
    raise SystemExit(f'still over {a.max_mb} MB: shorten the clip or upload it as video')


if __name__ == '__main__':
    main()
