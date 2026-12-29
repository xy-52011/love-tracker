# -*- coding: utf-8 -*-
"""
把本地背景音乐合进成片（视频流直接复制，不重新编码）。

用法：
  python mux_bgm.py --audio 你的音乐.mp3
  python mux_bgm.py --audio 你的音乐.mp3 --video out/our-year.mp4 --out out/our-year-bgm.mp4

说明：
  音乐需要你放在本地（版权音乐无法由程序获取）。音乐比视频短会自动补静音，
  比视频长会截断，并在结尾做淡出。
"""
import argparse
import subprocess
from pathlib import Path

import config as C
from render import Timeline, resolve_ffmpeg


def main():
    ap = argparse.ArgumentParser(description="把背景音乐合进成片")
    ap.add_argument("--audio", required=True, help="本地音乐文件路径（mp3 / m4a / wav）")
    ap.add_argument("--video", default=str(C.VIDEO_OUT), help="无声成片路径")
    ap.add_argument("--out", default=None, help="输出路径（默认在成片旁加 -bgm）")
    ap.add_argument("--fade-in", type=float, default=1.2, help="音乐淡入时长（秒）")
    ap.add_argument("--fade-out", type=float, default=2.5, help="音乐淡出时长（秒）")
    args = ap.parse_args()

    video = Path(args.video)
    if not video.exists():
        raise SystemExit(f"找不到成片：{video}")
    out = Path(args.out) if args.out else video.with_name(video.stem + "-bgm.mp4")

    duration = Timeline(C.SCENES).total
    fade_out_start = max(0.0, duration - args.fade_out)
    audio_filter = (
        f"[1:a]apad,atrim=0:{duration:.3f},"
        f"afade=t=in:st=0:d={args.fade_in},"
        f"afade=t=out:st={fade_out_start:.3f}:d={args.fade_out}[a]"
    )
    cmd = [
        resolve_ffmpeg(), "-y", "-loglevel", "error",
        "-i", str(video), "-i", args.audio,
        "-filter_complex", audio_filter,
        "-map", "0:v", "-map", "[a]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        str(out),
    ]
    result = subprocess.run(cmd)
    if result.returncode != 0:
        raise SystemExit(f"ffmpeg 合成失败，退出码 {result.returncode}")
    print("done:", out)


if __name__ == "__main__":
    main()
