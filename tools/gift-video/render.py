# -*- coding: utf-8 -*-
"""
逐帧渲染器：Pillow + NumPy 画帧 → 管道喂给 FFmpeg 编码。
画面元素：流动渐变背景、柔光光晕、粒子（光点/心形/星光/气泡）、
拍立得卡片（白边 + 投影 + 倾斜）、手工胶带与贴画、缩放淡入上浮的文字。

所有可调内容都在 config.py。
"""
import argparse
import math
import os
import random
import shutil
import subprocess
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

import config as C
import stickers as S


# ---------- 基础工具 ----------
def clamp(x, lo=0.0, hi=1.0):
    return lo if x < lo else (hi if x > hi else x)


def ease_out_cubic(p):
    p = clamp(p)
    return 1 - (1 - p) ** 3


def ease_in_out(p):
    p = clamp(p)
    return p * p * (3 - 2 * p)


def ease_out_back(p):
    p = clamp(p)
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def lerp(a, b, k):
    return a + (b - a) * k


def lerp_color(c1, c2, k):
    return tuple(int(round(lerp(c1[i], c2[i], k))) for i in range(3))


def resolve_font():
    cands = []
    env = os.environ.get("GIFT_FONT")
    if env:
        cands.append(Path(env))
    cands += [
        C.BASE_DIR / "fonts" / "MiSans-Regular.otf",
        C.BASE_DIR.parents[2] / ".tools" / "fonts" / "MiSans-Regular.otf",
        Path(r"C:\Windows\Fonts\msyh.ttc"),
    ]
    for c in cands:
        if c.exists():
            return c
    raise SystemExit("找不到字体：请把 MiSans-Regular.otf 放到 tools/gift-video/fonts/，或设置环境变量 GIFT_FONT")


def resolve_ffmpeg():
    env = os.environ.get("FFMPEG")
    if env and Path(env).exists():
        return env
    local = C.BASE_DIR.parents[2] / ".tools" / "ffmpeg"
    if local.exists():
        for p in sorted(local.rglob("ffmpeg.exe")):
            return str(p)
        for p in sorted(local.rglob("ffmpeg")):
            return str(p)
    found = shutil.which("ffmpeg")
    if found:
        return found
    raise SystemExit("找不到 ffmpeg：请设置环境变量 FFMPEG 指向 ffmpeg.exe")


FONT_PATH = resolve_font()
_fonts = {}
_text_cache = {}
_label_cache = {}
_sprite_cache = {}


def font(size):
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(str(FONT_PATH), size)
    return _fonts[size]


def base_text(text, size, color, bold=0):
    """渲染一行文字（带缓存），bold 用描边模拟加粗"""
    key = (text, size, color, bold)
    if key not in _text_cache:
        f = font(size)
        probe = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
        bbox = probe.textbbox((0, 0), text, font=f, stroke_width=bold)
        pad = 14
        img = Image.new("RGBA", (bbox[2] - bbox[0] + pad * 2, bbox[3] - bbox[1] + pad * 2), (0, 0, 0, 0))
        ImageDraw.Draw(img).text((pad - bbox[0], pad - bbox[1]), text, font=f, fill=color + (255,),
                                 stroke_width=bold, stroke_fill=color + (255,))
        _text_cache[key] = img
    return _text_cache[key]


def anim_text(text, size, color, bold, alpha, scale):
    img = base_text(text, size, color, bold)
    if abs(scale - 1) > 0.003:
        img = img.resize((max(1, int(img.width * scale)), max(1, int(img.height * scale))), Image.LANCZOS)
    if alpha < 0.999:
        img = img.copy()
        img.putalpha(img.getchannel("A").point([int(v * clamp(alpha)) for v in range(256)]))
    return img


_probe = ImageDraw.Draw(Image.new("RGBA", (8, 8)))


def text_width(text, size, bold=0):
    bbox = _probe.textbbox((0, 0), text, font=font(size), stroke_width=bold)
    return bbox[2] - bbox[0]


def wrap_text(text, size, bold, max_w):
    if text_width(text, size, bold) <= max_w:
        return [text]
    lines, cur = [], ""
    for ch in text:
        if cur and text_width(cur + ch, size, bold) > max_w:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def paste_center(bg, img, cx, cy, alpha=1.0):
    """把 img 以 (cx, cy) 为中心贴到 bg 上，自动裁剪越界部分"""
    x = int(round(cx - img.width / 2))
    y = int(round(cy - img.height / 2))
    sx, sy = max(0, -x), max(0, -y)
    ex, ey = min(img.width, bg.width - x), min(img.height, bg.height - y)
    if ex <= sx or ey <= sy:
        return
    if (sx, sy, ex, ey) != (0, 0, img.width, img.height):
        img = img.crop((sx, sy, ex, ey))
    if alpha < 0.999:
        img = img.copy()
        img.putalpha(img.getchannel("A").point([int(v * clamp(alpha)) for v in range(256)]))
    bg.alpha_composite(img, (x + sx, y + sy))


# ---------- 时间线 ----------
class Timeline:
    def __init__(self, scenes):
        self.scenes = scenes
        self.starts = []
        acc = 0.0
        for s in scenes:
            self.starts.append(acc)
            acc += s.get("duration", C.PHOTO_DURATION)
        self.total = acc
        self.count = len(scenes)

    def index(self, t):
        for i in range(self.count - 1, -1, -1):
            if t >= self.starts[i]:
                return i
        return 0

    def local(self, t):
        i = self.index(t)
        return i, t - self.starts[i]

    def mix(self, t, window=0.45):
        """场景交界处平滑过渡：返回 (场景 i, 场景 j, 混合系数 k)"""
        i = self.index(t)
        if i + 1 < self.count:
            k = (t - (self.starts[i + 1] - window)) / (2 * window)
            if k > 0:
                return i, i + 1, ease_in_out(k)
        if i > 0:
            k = (t - (self.starts[i] - window)) / (2 * window)
            if k < 1:
                return i - 1, i, ease_in_out(k)
        return i, i, 0.0


# ---------- 背景：流动渐变 + 柔光光晕 + 暗角（低分辨率计算再放大） ----------
LW, LH = C.W // 4, C.H // 4
_yy, _xx = np.mgrid[0:LH, 0:LW].astype(np.float32)
_nx = (_xx - LW / 2) / (LW / 2)
_ny = (_yy - LH / 2) / (LH / 2)
_vd = np.sqrt((_nx * 0.95) ** 2 + (_ny * 0.85) ** 2)
VIGNETTE = (1.0 - 0.10 * np.clip(_vd - 0.55, 0, 1) ** 1.5).astype(np.float32)


def build_glows(seed=11):
    rng = random.Random(seed)
    glows = []
    for _ in range(5):
        glows.append({
            "ax": rng.uniform(0.30, 0.80), "ay": rng.uniform(0.28, 0.72),
            "fx": rng.uniform(0.04, 0.09), "fy": rng.uniform(0.05, 0.10),
            "px": rng.uniform(0, 6.28), "py": rng.uniform(0, 6.28),
            "r": rng.uniform(85, 165), "s": rng.uniform(0.12, 0.24),
        })
    return glows


def scene_mix(tl, t):
    i, j, k = tl.mix(t)
    a, b = tl.scenes[i], tl.scenes[j]

    def col(key):
        return lerp_color(a[key], b[key], k) if k > 0 else a[key]

    def num(key, default):
        va, vb = a.get(key, default), b.get(key, default)
        return lerp(va, vb, k) if k > 0 else va

    pa, pb = a.get("particles", {}), b.get("particles", {})
    particles = {
        kind: (lerp(pa.get(kind, 0.0), pb.get(kind, 0.0), k) if k > 0 else pa.get(kind, 0.0))
        for kind in PARTICLE_KINDS
    }
    return {"c1": col("c1"), "c2": col("c2"), "glow": col("glow"),
            "angle": num("angle", -0.6), "particles": particles}


def background(t, mix, glows):
    c1 = np.array(mix["c1"], dtype=np.float32)
    c2 = np.array(mix["c2"], dtype=np.float32)
    gc = np.array(mix["glow"], dtype=np.float32)

    angle = mix["angle"] + 0.22 * math.sin(t * 0.45)      # 渐变方向缓慢摆动
    phase = 0.05 * math.sin(t * 0.3)                       # 渐变缓慢流动
    ca, sa = math.cos(angle), math.sin(angle)
    tt = np.clip((_nx * ca + _ny * sa + 1) / 2 + phase, 0, 1)
    tt = tt * tt * (3 - 2 * tt)
    base = c1[None, None, :] * (1 - tt[..., None]) + c2[None, None, :] * tt[..., None]

    for g in glows:                                        # 大柔光 bokeh 缓慢漂移
        gx = LW * (0.5 + g["ax"] * math.sin(2 * math.pi * g["fx"] * t + g["px"]))
        gy = LH * (0.5 + g["ay"] * math.sin(2 * math.pi * g["fy"] * t + g["py"]))
        d2 = ((_xx - gx) / g["r"]) ** 2 + ((_yy - gy) / g["r"]) ** 2
        m = np.clip(1 - d2, 0, 1) ** 2 * g["s"]
        base += (gc[None, None, :] - base) * m[..., None]

    base *= VIGNETTE[..., None]
    arr = np.clip(base, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB").resize((C.W, C.H), Image.BICUBIC).convert("RGBA")


# ---------- 粒子：光点 / 心形 / 星光 / 上升气泡（位置由时间解析计算，可任意帧复现） ----------
PARTICLE_KINDS = ("dot", "heart", "sparkle", "bubble")
PARTICLE_COLORS = {
    "dot": [(255, 236, 190), (244, 170, 190), (255, 255, 255)],
    "heart": [(240, 150, 172), (246, 180, 198), (226, 168, 208)],
    "sparkle": [(255, 255, 255), (250, 240, 255), (255, 244, 214)],
    "bubble": [(255, 255, 255), (232, 248, 242)],
}
PARTICLE_COUNT = {"dot": 26, "heart": 14, "sparkle": 34, "bubble": 12}
SIZE_RANGE = {"dot": (10, 26), "heart": (20, 44), "sparkle": (20, 56), "bubble": (16, 36)}
SPEED_RANGE = {"dot": (16, 46), "heart": (22, 54), "sparkle": (0, 0), "bubble": (-64, -28)}
BASE_ALPHA = {"dot": 0.85, "heart": 0.80, "sparkle": 0.95, "bubble": 0.70}


def build_particles(seed=7):
    rng = random.Random(seed)
    groups = {}
    for kind in PARTICLE_KINDS:
        items = []
        for _ in range(PARTICLE_COUNT[kind]):
            items.append({
                "x0": rng.uniform(0, C.W + 60),
                "y0": rng.uniform(0, C.H + 120),
                "size": rng.uniform(*SIZE_RANGE[kind]),
                "phase": rng.uniform(0, 2 * math.pi),
                "drift": rng.uniform(-16, 16),
                "speed": rng.uniform(*SPEED_RANGE[kind]),
                "wob": rng.uniform(6, 18),
                "color": rng.choice(PARTICLE_COLORS[kind]),
            })
        groups[kind] = items
    return groups


def particle_sprite(kind, color, size):
    key = (kind, color, int(size))
    if key not in _sprite_cache:
        if kind == "dot":
            img = S.soft_glow(int(size * 4.5), color, 0.9)
        elif kind == "heart":
            img = S.soft_heart(int(size), color)
        elif kind == "sparkle":
            img = S.sparkle(int(size), color)
        else:
            img = S.ring(int(size), color, 2)
        _sprite_cache[key] = img
    return _sprite_cache[key]


def draw_particles(bg, t, intensity, groups):
    for kind in PARTICLE_KINDS:
        a = intensity.get(kind, 0.0)
        if a < 0.03:
            continue
        for p in groups[kind]:
            y = (p["y0"] + p["speed"] * t) % (C.H + 120) - 60
            x = (p["x0"] + p["drift"] * t + p["wob"] * math.sin(t * 0.7 + p["phase"])) % (C.W + 60) - 30
            if y < -70 or y > C.H + 70:
                continue
            if kind == "sparkle":
                breathe = 0.25 + 0.75 * (0.5 + 0.5 * math.sin(t * 2.4 + p["phase"]))
            else:
                breathe = 0.55 + 0.45 * math.sin(t * 1.5 + p["phase"])
            paste_center(bg, particle_sprite(kind, p["color"], p["size"]), x, y, a * breathe * BASE_ALPHA[kind])


# ---------- 画面四周的贴画 ----------
class Sticker:
    __slots__ = ("img", "x", "y", "rot", "wob", "freq", "phase", "twinkle", "drift")


def make_sticker(kind, variant, rng):
    if kind == "heart":
        return S.heart_sticker(width=rng.uniform(50, 78), color=rng.choice(C.HEART_COLORS))
    if kind == "star":
        return S.star_sticker(size=rng.uniform(46, 68), color=rng.choice(C.STAR_COLORS))
    if kind == "dot":
        return S.dot_sticker(size=rng.uniform(22, 38), color=rng.choice(C.DOT_COLORS))
    if kind == "doodle":
        return S.doodle(variant or "squiggle", size=rng.uniform(100, 140),
                        color=rng.choice(C.DOODLE_COLORS), seed=rng.randrange(1000))
    raise ValueError(f"未知贴画类型: {kind}")


def free_zones(reserved):
    """返回可以放贴画的矩形区域（避开 reserved）"""
    rx0, ry0, rx1, ry1 = reserved
    zones = []
    if ry0 > 140:
        zones.append((60, 70, C.W - 60, ry0 - 40))
    if ry1 < C.H - 140:
        zones.append((60, ry1 + 40, C.W - 60, C.H - 70))
    if rx0 > 110:
        zones.append((40, max(ry0, 70), rx0 - 30, min(ry1, C.H - 70)))
    if rx1 < C.W - 110:
        zones.append((rx1 + 30, max(ry0, 70), C.W - 40, min(ry1, C.H - 70)))
    return [z for z in zones if z[2] - z[0] > 20 and z[3] - z[1] > 20]


def sample_zone(rng, zones):
    areas = [(z[2] - z[0]) * (z[3] - z[1]) for z in zones]
    r = rng.uniform(0, sum(areas))
    for z, a in zip(zones, areas):
        if r <= a:
            return rng.uniform(z[0], z[2]), rng.uniform(z[1], z[3])
        r -= a
    z = zones[-1]
    return rng.uniform(z[0], z[2]), rng.uniform(z[1], z[3])


def build_stickers(scene, idx, reserved):
    rng = random.Random(2026 + idx * 97)
    zones = free_zones(reserved)
    if not zones:
        return []
    placed, out = [], []
    for spec in scene.get("stickers", []):
        kind, _, variant = spec.partition(":")
        x, y = sample_zone(rng, zones)
        for _ in range(120):
            cand = sample_zone(rng, zones)
            x, y = cand
            if all(math.hypot(cand[0] - px, cand[1] - py) > 135 for px, py in placed):
                break
        placed.append((x, y))
        st = Sticker()
        st.img = make_sticker(kind, variant, rng)
        st.x, st.y = x, y
        st.rot = rng.uniform(-12, 12) if kind == "doodle" else rng.uniform(-20, 20)
        st.wob = rng.uniform(2.0, 6.0)          # 晃动幅度（度）
        st.freq = rng.uniform(0.6, 1.4)         # 晃动速度
        st.phase = rng.uniform(0, 2 * math.pi)
        st.twinkle = rng.uniform(0.05, 0.25) if kind != "doodle" else 0.0
        st.drift = rng.uniform(4, 12)           # 轻微上下漂浮（像素）
        out.append(st)
    return out


def draw_stickers(bg, stickers, t, alpha):
    if alpha <= 0.01:
        return
    for s in stickers:
        rot = s.rot + s.wob * math.sin(t * s.freq + s.phase)
        dy = s.drift * math.sin(t * 0.55 + s.phase * 1.3)
        tw = 1.0 - s.twinkle * (0.5 + 0.5 * math.sin(t * 1.4 + s.phase))
        img = s.img.rotate(rot, resample=Image.BICUBIC) if abs(rot - s.rot) > 0.05 else s.img
        paste_center(bg, img, s.x, s.y + dy, alpha * tw)


def sticker_alpha(lt, dur):
    return ease_out_cubic((lt - 0.15) / 0.6) * (1 - ease_in_out((lt - (dur - 0.4)) / 0.4))


# ---------- 拍立得卡片 ----------
class Card:
    """白边相框 + 柔和投影 + 轻微倾斜 + 胶带 + 日期/地点贴纸 + 字幕（字幕带淡入上浮动效）"""

    PAD = 110
    BORDER = 44
    CAPTION_H = 200
    PHOTO_MAX = {"portrait": (800, 1180), "landscape": (900, 700)}

    def __init__(self, scene, idx):
        self.tilt = scene.get("tilt", -2.0)
        self.phase = random.Random(500 + idx).uniform(0, 2 * math.pi)

        photo = ImageOps.exif_transpose(Image.open(C.PHOTO_DIR / scene["photo"])).convert("RGB")
        w0, h0 = photo.size
        max_w, max_h = self.PHOTO_MAX["portrait" if h0 >= w0 else "landscape"]
        k = min(max_w / w0, max_h / h0)
        pw, ph = int(round(w0 * k)), int(round(h0 * k))
        photo = photo.resize((pw, ph), Image.LANCZOS)

        cw, ch = pw + self.BORDER * 2, self.BORDER + ph + self.CAPTION_H
        self.cw, self.ch = cw, ch
        self.cx, self.cy = C.W / 2, C.H * C.CARD_CENTER_Y
        P = self.PAD

        base = Image.new("RGBA", (cw + 2 * P, ch + 2 * P), (0, 0, 0, 0))

        # 柔和投影
        sh = Image.new("L", base.size, 0)
        ImageDraw.Draw(sh).rounded_rectangle([P + 4, P + 22, P + cw + 4, P + ch + 22], radius=10, fill=255)
        sh = sh.filter(ImageFilter.GaussianBlur(30)).point(lambda v: int(v * 0.30))
        shadow = Image.new("RGBA", base.size, (110, 78, 92, 0))
        shadow.putalpha(sh)
        base.alpha_composite(shadow)

        # 白边相框 + 照片
        frame = Image.new("RGBA", base.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        d.rectangle([P, P, P + cw - 1, P + ch - 1], fill=(255, 253, 250, 255))
        frame.paste(photo, (P + self.BORDER, P + self.BORDER))
        d.rectangle([P + self.BORDER, P + self.BORDER, P + self.BORDER + pw - 1, P + self.BORDER + ph - 1],
                    outline=(238, 232, 228, 255), width=2)
        base.alpha_composite(frame)

        # 手工胶带（压在照片上沿两角）
        tape_color = C.TAPE_COLORS.get(scene.get("tape", "peach"), C.TAPE_COLORS["peach"])
        t1 = S.tape(w=230, h=62, color=tape_color, pattern="dots", seed=idx * 2 + 1)
        t2 = S.tape(w=230, h=62, color=tape_color, pattern="stripe", seed=idx * 2 + 2)
        t1 = t1.rotate(-9, resample=Image.BICUBIC, expand=True)
        t2 = t2.rotate(8, resample=Image.BICUBIC, expand=True)
        paste_center(base, t1, P + 120, P + self.BORDER + 16)
        paste_center(base, t2, P + cw - 120, P + self.BORDER + 18)

        # 日期 / 地点 文字贴纸（压在卡片上沿）
        if scene.get("date"):
            lab = S.label(scene["date"], font(46), bg=(255, 255, 255), fg=C.TEXT_DEEP, bold=2)
            lab = lab.rotate(-5, resample=Image.BICUBIC, expand=True)
            paste_center(base, lab, P + 18 + lab.width / 2, P - 22)
        if scene.get("tag"):
            lab = S.label(scene["tag"], font(36), bg=C.ROSE, fg=C.TEXT_DEEP, bold=1, pad_x=22, pad_y=11)
            lab = lab.rotate(4, resample=Image.BICUBIC, expand=True)
            paste_center(base, lab, P + cw - 18 - lab.width / 2, P - 20)

        self.base = base

        # 字幕（卡片底部白边里）
        area_top = P + self.BORDER + ph
        max_w = pw - 30
        main_lines = wrap_text(scene.get("caption", ""), 50, 1, max_w) if scene.get("caption") else []
        sub_lines = wrap_text(scene.get("sub", ""), 34, 0, max_w) if scene.get("sub") else []
        main_lh, sub_lh, gap = 62, 46, 10
        total = len(main_lines) * main_lh + ((gap + len(sub_lines) * sub_lh) if sub_lines else 0)
        y = area_top + (self.CAPTION_H - total) / 2
        self.caption_items = []
        if main_lines:
            self.caption_items.append((self._stack(main_lines, 50, C.TEXT_MAIN, 1, main_lh),
                                       y + len(main_lines) * main_lh / 2, 0.75))
            y += len(main_lines) * main_lh + gap
        if sub_lines:
            self.caption_items.append((self._stack(sub_lines, 34, C.TEXT_SUB, 0, sub_lh),
                                       y + len(sub_lines) * sub_lh / 2, 1.10))
        self.cap_cx = P + cw / 2
        self._steady = None

    @staticmethod
    def _stack(lines, size, color, bold, lh):
        layers = [base_text(t, size, color, bold) for t in lines]
        w = max(l.width for l in layers)
        img = Image.new("RGBA", (w, lh * len(lines) + 20), (0, 0, 0, 0))
        for n, l in enumerate(layers):
            img.alpha_composite(l, (int((w - l.width) / 2), int(n * lh + (lh - l.height) / 2)))
        return img

    def local(self, lt):
        """卡片本地合成：底图 + 字幕（淡入 + 上浮 + 轻微缩放）"""
        items = []
        for layer, cy, start in self.caption_items:
            e = ease_out_cubic((lt - start) / 0.7)
            items.append((layer, cy + (1 - e) * 20, e, 1.06 - 0.06 * e))
        if all(e >= 0.999 for _, _, e, _ in items):
            if self._steady is None:
                img = self.base.copy()
                for layer, cy, _, _ in items:
                    paste_center(img, layer, self.cap_cx, cy)
                self._steady = img
            return self._steady
        img = self.base.copy()
        for layer, cy, e, sc in items:
            if e <= 0.01:
                continue
            l = layer
            if abs(sc - 1) > 0.003:
                l = l.resize((max(1, int(l.width * sc)), max(1, int(l.height * sc))), Image.LANCZOS)
            paste_center(img, l, self.cap_cx, cy, e)
        return img

    def draw(self, bg, t, lt, dur):
        e_in = ease_out_cubic((lt - 0.10) / 0.85)
        e_out = ease_in_out((lt - (dur - 0.45)) / 0.45)
        alpha = e_in * (1 - e_out)
        if alpha <= 0.01:
            return
        img = self.local(lt)
        scale = (0.90 + 0.10 * e_in) * (1 + 0.015 * e_out)
        rot = self.tilt + (1 - e_in) * -8 + 0.45 * math.sin(2 * math.pi * 0.21 * t + self.phase)
        cy = self.cy + (1 - e_in) * -80 + 5 * math.sin(2 * math.pi * 0.17 * t + self.phase * 1.7) - 26 * e_out
        if abs(scale - 1) > 0.003:
            img = img.resize((max(1, int(img.width * scale)), max(1, int(img.height * scale))), Image.BILINEAR)
        img = img.rotate(rot, resample=Image.BICUBIC, expand=True)
        paste_center(bg, img, self.cx, cy, alpha)

    def reserved(self):
        """贴画需要避开的区域（卡片本体 + 上方贴纸）"""
        return (self.cx - self.cw / 2 - 30, self.cy - self.ch / 2 - 90,
                self.cx + self.cw / 2 + 30, self.cy + self.ch / 2 + 40)


# ---------- 片头 / 结尾文字 ----------
def draw_text_line(bg, text, size, color, cx, cy, p, bold=0, out=1.0, rise=26, scale_from=1.16):
    """标题入场：缩放 + 淡入 + 上浮"""
    e = ease_out_cubic(p)
    if e <= 0.01 or out <= 0.01:
        return
    img = anim_text(text, size, color, bold, e * out, scale_from - (scale_from - 1) * e)
    paste_center(bg, img, cx, cy + (1 - e) * rise)


def draw_label_anim(bg, text, cx, cy, p, size=38, bg_color=(255, 255, 255), fg=C.TEXT_DEEP, rot=-4, out=1.0):
    e = ease_out_cubic(p)
    if e <= 0.01 or out <= 0.01 or not text:
        return
    key = ("label", text, size, bg_color, fg, rot)
    if key not in _label_cache:
        _label_cache[key] = S.label(text, font(size), bg=bg_color, fg=fg, bold=1).rotate(
            rot, resample=Image.BICUBIC, expand=True)
    img = _label_cache[key]
    sc = 1.15 - 0.15 * e
    if abs(sc - 1) > 0.003:
        img = img.resize((max(1, int(img.width * sc)), max(1, int(img.height * sc))), Image.LANCZOS)
    paste_center(bg, img, cx, cy + (1 - e) * 18, e * out)


def draw_title(bg, sc, lt):
    dur = sc["duration"]
    out = 1 - ease_in_out((lt - (dur - 0.6)) / 0.6)
    if out <= 0.01:
        return
    draw_label_anim(bg, sc.get("tag", ""), C.W / 2, 770, (lt - 0.25) / 0.7, out=out)
    draw_text_line(bg, sc["title"], 132, C.TEXT_DEEP, C.W / 2, 950, (lt - 0.45) / 0.9, bold=3, out=out)
    draw_text_line(bg, sc["subtitle"], 48, C.TEXT_SUB, C.W / 2, 1115, (lt - 1.15) / 0.9, out=out)


def draw_ending(bg, sc, lt, t):
    dur = sc["duration"]
    out = 1 - ease_in_out((lt - (dur - 0.9)) / 0.7)
    if out <= 0.01:
        return
    for text, size, color, cy, start, bold in sc["lines"]:
        draw_text_line(bg, text, size, color, C.W / 2, cy, (lt - start) / 0.9, bold=bold, out=out)
    p = (lt - sc.get("gift_at", 3.0)) / 0.8
    if p > 0:
        if "gift" not in _sprite_cache:
            _sprite_cache["gift"] = S.gift_box(300)
        img = _sprite_cache["gift"]
        sc_ = 0.6 + 0.4 * ease_out_back(p)
        if abs(sc_ - 1) > 0.003:
            img = img.resize((max(1, int(img.width * sc_)), max(1, int(img.height * sc_))), Image.LANCZOS)
        bounce = 9 * math.sin(2 * math.pi * 0.45 * t)
        paste_center(bg, img, C.W / 2, sc.get("gift_y", 1150) + bounce, clamp(p * 2) * out)


# ---------- 渲染器 ----------
class Renderer:
    def __init__(self):
        for sc in C.SCENES:
            sc.setdefault("duration", C.PHOTO_DURATION)
        self.tl = Timeline(C.SCENES)
        self.glows = build_glows()
        self.particles = build_particles()
        self.cards = {}
        self.stickers = {}
        for i, sc in enumerate(self.tl.scenes):
            sc["c1"], sc["c2"] = sc["colors"]
            if sc["type"] == "photo":
                card = Card(sc, i)
                self.cards[i] = card
                reserved = card.reserved()
            else:
                reserved = sc.get("reserved", (110, 520, C.W - 110, 1420))
            self.stickers[i] = build_stickers(sc, i, reserved)

    def frame(self, t):
        i, lt = self.tl.local(t)
        sc = self.tl.scenes[i]
        mix = scene_mix(self.tl, t)
        bg = background(t, mix, self.glows)
        draw_particles(bg, t, mix["particles"], self.particles)
        draw_stickers(bg, self.stickers[i], t, sticker_alpha(lt, sc["duration"]))
        if sc["type"] == "photo":
            self.cards[i].draw(bg, t, lt, sc["duration"])
        elif sc["type"] == "title":
            draw_title(bg, sc, lt)
        else:
            draw_ending(bg, sc, lt, t)
        return bg.convert("RGB")


def render_preview(r):
    """每个分镜取一帧，输出预览图 + 联系表"""
    C.PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    thumbs = []
    for i, sc in enumerate(r.tl.scenes):
        t = r.tl.starts[i] + sc["duration"] * 0.55
        img = r.frame(t)
        img.save(C.PREVIEW_DIR / f"scene_{i:02d}.jpg", quality=92)
        thumbs.append(img.resize((270, 480), Image.LANCZOS))
        print(f"preview scene {i:02d}  t={t:.2f}s  {sc.get('photo', sc['type'])}", flush=True)
    cols = 6
    rows = math.ceil(len(thumbs) / cols)
    gap = 12
    sheet = Image.new("RGB", (cols * 270 + (cols + 1) * gap, rows * 480 + (rows + 1) * gap), (255, 255, 255))
    for n, th in enumerate(thumbs):
        sheet.paste(th, (gap + (n % cols) * (270 + gap), gap + (n // cols) * (480 + gap)))
    sheet.save(C.PREVIEW_DIR / "contact_sheet.jpg", quality=88)
    print("contact sheet:", C.PREVIEW_DIR / "contact_sheet.jpg")


def export_cover(r):
    out = C.VIDEO_OUT.parent / "cover.jpg"
    out.parent.mkdir(parents=True, exist_ok=True)
    r.frame(r.tl.scenes[0]["duration"] * 0.55).save(out, quality=90)
    print("cover:", out)


def render_video(r, out_path, start, end, crf, preset):
    ff = resolve_ffmpeg()
    f0, f1 = int(round(start * C.FPS)), int(round(end * C.FPS))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ff, "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{C.W}x{C.H}", "-r", str(C.FPS), "-i", "-",
        "-an",
        "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
        "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
        "-profile:v", "high", "-level", "4.2",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
        "-movflags", "+faststart",
        str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    total = f1 - f0
    for n, fi in enumerate(range(f0, f1), start=1):
        proc.stdin.write(r.frame(fi / C.FPS).tobytes())
        if n % 90 == 0 or n == total:
            el = time.time() - t0
            print(f"frame {n}/{total}  {el:.0f}s  {el / n * 1000:.0f} ms/frame", flush=True)
    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise SystemExit(f"ffmpeg 编码失败，退出码 {rc}")
    print(f"done: {out_path}  ({time.time() - t0:.0f}s)")


def main():
    ap = argparse.ArgumentParser(description="一周年回顾视频渲染器")
    ap.add_argument("--preview", action="store_true", help="只输出每个分镜的预览图 + 联系表")
    ap.add_argument("--cover", action="store_true", help="导出封面图（片头定格帧）")
    ap.add_argument("--range", nargs=2, type=float, metavar=("START", "END"), help="只渲染某个时间区间（秒）")
    ap.add_argument("--out", type=str, default=None, help="输出文件路径")
    ap.add_argument("--crf", type=int, default=20, help="画质（越小越清晰，文件越大）")
    ap.add_argument("--preset", type=str, default="medium", help="x264 编码速度档位")
    args = ap.parse_args()

    r = Renderer()
    print(f"scenes={r.tl.count}  total={r.tl.total:.2f}s  frames={int(round(r.tl.total * C.FPS))}", flush=True)

    if args.preview:
        render_preview(r)
        return
    if args.cover:
        export_cover(r)
        return

    start, end = args.range if args.range else (0.0, r.tl.total)
    out = Path(args.out) if args.out else C.VIDEO_OUT
    render_video(r, out, start, end, args.crf, args.preset)
    if not args.out and not args.range:
        # 完整渲染时留一份无声原片在 out/，合成音乐时用它作输入
        C.OUT_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(out, C.SILENT_OUT)
        print("silent master:", C.SILENT_OUT)


if __name__ == "__main__":
    main()
