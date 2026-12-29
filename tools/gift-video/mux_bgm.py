# -*- coding: utf-8 -*-
"""
把本地背景音乐合进成片，并输出线上可用的压缩版本。

用法：
  python mux_bgm.py --audio 你的音乐.mp3
  python mux_bgm.py --audio 你的音乐.mp3 --max-mb 0     # 只合成，不压缩
  python mux_bgm.py --audio 你的音乐.mp3 --out out/test.mp4

说明：
  音乐需要你放在本地（版权音乐无法由程序获取）。--audio 也可以直接给视频文件
  （比如从 B 站下载的 MV），脚本会只取里面的音轨。
  音乐比视频短会自动补静音，比视频长会截断，并在结尾做淡出。

  输入是渲染器留下的无声原片 out/our-year-silent.mp4，输出两个文件：
    out/our-year-hq.mp4         高清母版（视频流直接复制，不重新编码），本地保存 / 微信发送用
    public/gift/our-year.mp4    线上版本，限制在 --max-mb（默认 9.9 MiB）以内
  托管平台限制单个视频文件不超过 10 MiB，所以线上版本会重新编码视频流。
"""
import argparse
import shutil
import subprocess
from pathlib import Path

import config as C
from render import Timeline, resolve_ffmpeg


def run(cmd):
    result = subprocess.run(cmd)
    if result.returncode != 0:
        raise SystemExit(f"ffmpeg 失败，退出码 {result.returncode}")


def compress(src: Path, dst: Path, max_bytes: int, duration: float):
    """把成片压到 max_bytes 以内（视频两遍编码，音频 112k）。"""
    if src.stat().st_size <= max_bytes:
        shutil.copy2(src, dst)
        return
    audio_kbps = 112
    video_bytes = (max_bytes - audio_kbps * 1000 / 8 * duration) * 0.985
    video_kbps = max(200, int(video_bytes * 8 / duration / 1000))
    common = [
        resolve_ffmpeg(), "-y", "-loglevel", "error", "-i", str(src),
        "-c:v", "libx264", "-preset", "slow",
        "-b:v", f"{video_kbps}k", "-maxrate", f"{video_kbps * 2}k", "-bufsize", f"{video_kbps * 4}k",
        "-x264-params", "aq-mode=3", "-passlogfile", str(C.OUT_DIR / "compress-pass"),
    ]
    run(common + ["-pass", "1", "-an", "-f", "mp4", "NUL"])
    run(common + ["-pass", "2", "-c:a", "aac", "-b:a", f"{audio_kbps}k", "-movflags", "+faststart", str(dst)])
    for leftover in C.OUT_DIR.glob("compress-pass*"):
        leftover.unlink(missing_ok=True)
    size = dst.stat().st_size
    if size > max_bytes:
        raise SystemExit(f"压缩后仍然超过大小上限：{size} > {max_bytes}，请调小 --max-mb")


def main():
    ap = argparse.ArgumentParser(description="把背景音乐合进成片")
    ap.add_argument("--audio", required=True, help="本地音乐或视频文件路径（mp3 / m4a / wav / mp4）")
    ap.add_argument("--video", default=str(C.SILENT_OUT), help="无声原片路径（默认 out/our-year-silent.mp4）")
    ap.add_argument("--out", default=None, help="线上版本输出路径（默认 public/gift/our-year.mp4）")
    ap.add_argument("--max-mb", type=float, default=9.9, help="线上版本大小上限（MiB，0 表示不压缩）")
    ap.add_argument("--fade-in", type=float, default=1.2, help="音乐淡入时长（秒）")
    ap.add_argument("--fade-out", type=float, default=2.5, help="音乐淡出时长（秒）")
    ap.add_argument("--volume", type=float, default=0.0, help="音量调整（dB，负数为降低，例如 -2）")
    args = ap.parse_args()

    video = Path(args.video)
    if not video.exists():
        raise SystemExit(f"找不到无声原片：{video}（先运行 python render.py 渲染）")
    out = Path(args.out) if args.out else C.VIDEO_OUT
    if out.resolve() == video.resolve():
        raise SystemExit("输入和输出不能是同一个文件")

    duration = Timeline(C.SCENES).total
    fade_out_start = max(0.0, duration - args.fade_out)
    volume = f"volume={args.volume}dB," if args.volume else ""
    audio_filter = (
        f"[1:a]apad,atrim=0:{duration:.3f},{volume}"
        f"afade=t=in:st=0:d={args.fade_in},"
        f"afade=t=out:st={fade_out_start:.3f}:d={args.fade_out}[a]"
    )

    C.OUT_DIR.mkdir(parents=True, exist_ok=True)
    hq = C.HQ_OUT
    run([
        resolve_ffmpeg(), "-y", "-loglevel", "error",
        "-i", str(video), "-i", args.audio,
        "-filter_complex", audio_filter,
        "-map", "0:v", "-map", "[a]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        str(hq),
    ])
    print("高清母版:", hq)

    out.parent.mkdir(parents=True, exist_ok=True)
    if args.max_mb > 0:
        compress(hq, out, int(args.max_mb * 1024 * 1024), duration)
    else:
        shutil.copy2(hq, out)
    print("线上版本:", out, f"({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
