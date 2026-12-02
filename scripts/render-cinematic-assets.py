#!/usr/bin/env python3
"""Render local cinematic media from the original generated ASCENSION observatory posters.

Requires Pillow and ffmpeg. Keeps all text live in HTML; clips are decorative only.
"""
from pathlib import Path
import math
import subprocess
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
DESKTOP = PUBLIC / "observatory-desktop.png"
MOBILE = PUBLIC / "observatory-mobile.png"
W, H, FPS = 1280, 720, 24

def run(args):
    subprocess.run(args, check=True)

def make_arc(angle_deg=0):
    size = 600
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    box = (44, 44, size - 44, size - 44)
    start, end = 297 + angle_deg, 339 + angle_deg
    d.arc(box, start=start, end=end, fill=(231, 212, 163, 82), width=18)
    glow = glow.filter(ImageFilter.GaussianBlur(10))
    crisp = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(crisp).arc(box, start=start, end=end, fill=(241, 228, 194, 205), width=4)
    return Image.alpha_composite(glow, crisp)

def compose_frame(source, rank=False):
    im = Image.open(source).convert("RGB").resize((W, H), Image.Resampling.LANCZOS).convert("RGBA")
    if rank:
        tint = Image.new("RGBA", (W, H), (182, 143, 73, 18))
        im = Image.alpha_composite(im, tint)
    im.alpha_composite(make_arc(), (660, 0))
    return im.convert("RGB")

def render(name, rank=False):
    temp = ROOT / "scripts" / f".{name}-frame.png"
    overlay = ROOT / "scripts" / f".{name}-arc.png"
    poster = PUBLIC / f"{name}-poster.webp"
    video = PUBLIC / f"{name}.mp4"
    compose_frame(DESKTOP, rank=rank).save(temp, format="PNG", optimize=True)
    make_arc().save(overlay, format="PNG", optimize=True)
    if rank:
        z = "1+0.12*sin(PI*on/67)"
        x = "(iw-iw/zoom)*(0.50+0.16*sin(PI*on/67))"
        y = "(ih-ih/zoom)*(0.50-0.06*sin(PI*on/67))"
        frames = 68
        dur = "2.833333"
        angle = "PI*t/2.833333"
        color = "eq=brightness=0.012:saturation=1.06"
    else:
        z = "1+0.006*(1-cos(2*PI*on/167))"
        x = "(iw-iw/zoom)/2+2*sin(2*PI*on/167)"
        y = "(ih-ih/zoom)/2+1*sin(2*PI*on/167)"
        frames = 168
        dur = "7"
        angle = "2*PI*t/7"
        color = "eq=brightness=0.004:saturation=1.02"
    graph = (
        f"[0:v]{color},zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={W}x{H}:fps={FPS},format=yuv420p[base];"
        f"[1:v]format=rgba,rotate=angle='{angle}':ow=iw:oh=ih:c=none[arc];"
        f"[base][arc]overlay=x=660:y=0:shortest=1:format=auto,format=yuv420p[out]"
    )
    run([
        "ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-i", str(temp),
        "-loop", "1", "-framerate", str(FPS), "-i", str(overlay),
        "-filter_complex", graph, "-map", "[out]", "-an", "-t", dur,
        "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(video)
    ])
    run([
        "ffmpeg", "-y", "-i", str(video), "-frames:v", "1", "-c:v", "libwebp",
        "-quality", "82", str(poster)
    ])
    temp.unlink(missing_ok=True)
    overlay.unlink(missing_ok=True)
    print(f"{video.name}: {video.stat().st_size / 1024:.0f} KB; poster: {poster.stat().st_size / 1024:.0f} KB")

if __name__ == "__main__":
    # Optimized art-directed poster pair; keep the high-resolution PNG originals for later edits.
    Image.open(DESKTOP).convert("RGB").save(PUBLIC / "observatory-desktop.webp", "WEBP", quality=82, method=6)
    Image.open(MOBILE).convert("RGB").save(PUBLIC / "observatory-mobile.webp", "WEBP", quality=82, method=6)
    render("observatory-loop", rank=False)
    render("rank-insert", rank=True)
