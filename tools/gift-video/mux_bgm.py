# -*- coding: utf-8 -*-
"""
把本地背景音乐合进成片（视频流直接复制，不重新编码）。

用法：
  python mux_bgm.py --audio 你的音乐.mp3
  python mux_bgm.py --audio 你的音乐.mp3 --out out/test.mp4

说明：
  音乐需要你放在本地（版权音乐无法由程序获取）。--audio 也可以直接给视频文件
  （比如从 B 站下载的 MV），脚本会只取里面的音轨。
  音乐比视频短会自动补静音，比视频长会截断，并在结尾做淡出。
  默认直接覆盖 public/gift/our-year.mp4（页面用的就是它），
  覆盖前会把无声原片备份到 out/our-year-silent.mp4。
"""
import argparse
import shutil
import subprocess
from pathlib import Path

import config as C
from render import Timeline, resolve_ffmpeg


def main():
    ap = argparse.ArgumentParser(description="把背景音乐合进成片")
    ap.add_argument("--audio", required=True, help="本地音乐或视频文件路径（mp3 / m4a / wav / mp4）")
    ap.add_argument("--video", default=str(C.VIDEO_OUT), help="无声成片路径")
    ap.add_argument("--out", default=None, help="输出路径（默认覆盖 public/gift/our-year.mp4）")
    ap.add_argument("--fade-in", type=float, default=1.2, help="音乐淡入时长（秒）")
    ap.add_argument("--fade-out", type=float, default=2.5, help="音乐淡出时长（秒）")
    args = ap.parse_args()

    video = Path(args.video)
    if not video.exists():
        raise SystemExit(f"找不到成片：{video}")
    out = Path(args.out) if args.out else C.VIDEO_OUT

    if out.resolve() == video.resolve():
        # 覆盖原片前先备份无声版本，避免边读边写同一个文件
        backup = C.OUT_DIR / f"{video.stem}-silent.mp4"
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(video, backup)
        video = backup
        print("已备份无声原片:", backup)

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
