# -*- coding: utf-8 -*-
"""
程序化贴画库：胶带、爱心、星星、圆点、手绘涂鸦、文字贴纸、礼盒、粒子素材。
全部用代码画出来（不依赖外部图片），画完超采样缩小得到平滑边缘。
"""
import math
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter

K = 3  # 超采样倍数


# ---------- 基础工具 ----------
def _new(w, h):
    return Image.new("RGBA", (max(1, int(w)), max(1, int(h))), (0, 0, 0, 0))


def _down(img):
    return img.resize((max(1, img.width // K), max(1, img.height // K)), Image.LANCZOS)


def with_shadow(img, offset=(0, 5), blur=7, color=(126, 88, 100), alpha=80):
    """给贴画加一层柔和投影"""
    pad = int(blur * 2 + max(abs(offset[0]), abs(offset[1])))
    out = _new(img.width + pad * 2, img.height + pad * 2)
    shadow = _new(out.width, out.height)
    a = img.getchannel("A").point(lambda v: int(v * alpha / 255))
    shadow.paste(Image.new("RGBA", img.size, color + (255,)), (pad + offset[0], pad + offset[1]), a)
    shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
    out.alpha_composite(shadow)
    out.alpha_composite(img, (pad, pad))
    return out


def heart_points(cx, cy, size, n=160):
    """心形轮廓点（size ≈ 半宽）"""
    pts = []
    for i in range(n):
        t = i / n * 2 * math.pi
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * size / 17.0, cy - y * size / 17.0))
    return pts


def star_points(cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


# ---------- 贴画：爱心 / 星星 / 圆点（白边 + 投影，像模切贴纸） ----------
def heart_sticker(width=60, color=(240, 150, 172), outline=(255, 255, 255), outline_w=5, shadow=True):
    size = width * 17 / 32
    w = int(width + outline_w * 2 + 12)
    img = _new(w * K, w * K)
    d = ImageDraw.Draw(img)
    cy = w * K / 2 + size * K * 0.08
    d.polygon(heart_points(w * K / 2, cy, (size + outline_w) * K), fill=outline + (255,))
    d.polygon(heart_points(w * K / 2, cy, size * K), fill=color + (255,))
    hl = _new(img.width, img.height)
    ImageDraw.Draw(hl).ellipse([w * K * 0.30, w * K * 0.27, w * K * 0.41, w * K * 0.36], fill=(255, 255, 255, 120))
    img.alpha_composite(hl)
    img = _down(img)
    return with_shadow(img) if shadow else img


def star_sticker(size=56, color=(250, 214, 130), outline=(255, 255, 255), outline_w=5, shadow=True):
    w = int(size + outline_w * 2 + 12)
    img = _new(w * K, w * K)
    d = ImageDraw.Draw(img)
    cx, cy = w * K / 2, w * K / 2 + 2 * K
    d.polygon(star_points(cx, cy, (size / 2 + outline_w) * K, (size / 2 + outline_w) * K * 0.52), fill=outline + (255,))
    d.polygon(star_points(cx, cy, (size / 2) * K, (size / 2) * K * 0.52), fill=color + (255,))
    img = _down(img)
    return with_shadow(img) if shadow else img


def dot_sticker(size=30, color=(176, 220, 200), outline=(255, 255, 255), outline_w=4, shadow=True):
    w = int(size + outline_w * 2 + 10)
    img = _new(w * K, w * K)
    d = ImageDraw.Draw(img)
    c = w * K / 2
    d.ellipse([c - (size / 2 + outline_w) * K, c - (size / 2 + outline_w) * K,
               c + (size / 2 + outline_w) * K, c + (size / 2 + outline_w) * K], fill=outline + (255,))
    d.ellipse([c - size / 2 * K, c - size / 2 * K, c + size / 2 * K, c + size / 2 * K], fill=color + (255,))
    img = _down(img)
    return with_shadow(img, offset=(0, 3), blur=5, alpha=70) if shadow else img


# ---------- 贴画：手工胶带 ----------
def tape(w=220, h=62, color=(255, 224, 186), alpha=205, pattern="dots", seed=1):
    """半透明和纸胶带，两端锯齿"""
    rng = random.Random(seed)
    W, Hh = int(w * K), int(h * K)
    zig = int(7 * K)
    n = 6
    pts = [(0, 0), (W, 0)]
    for i in range(1, n):
        pts.append((W - (zig if i % 2 else 0), Hh * i / n))
    pts += [(W, Hh), (0, Hh)]
    for i in range(n - 1, 0, -1):
        pts.append((zig if i % 2 else 0, Hh * i / n))

    mask = Image.new("L", (W, Hh), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)

    body = _new(W, Hh)
    body.paste(color + (alpha,), (0, 0, W, Hh))
    d = ImageDraw.Draw(body)
    if pattern == "dots":
        for _ in range(int(w * h / 700)):
            x = rng.uniform(zig, W - zig)
            y = rng.uniform(5 * K, Hh - 5 * K)
            r = rng.uniform(2.0 * K, 3.6 * K)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 130))
    elif pattern == "stripe":
        step = 16 * K
        for i in range(-3, int(W / step) + 3):
            x = i * step
            d.line([(x, Hh), (x + Hh * 0.6, 0)], fill=(255, 255, 255, 80), width=int(4 * K))
    # 上下边缘略亮，像纸带
    d.line([(zig, 2 * K), (W - zig, 2 * K)], fill=(255, 255, 255, 90), width=int(2 * K))

    body.putalpha(ImageChops.multiply(body.getchannel("A"), mask))
    return _down(body)


# ---------- 贴画：文字贴纸（日期 / 地点） ----------
def label(text, font, bg=(255, 255, 255), fg=(176, 104, 120), pad_x=26, pad_y=13,
          radius=None, border=None, bold=0, shadow=True):
    """圆角文字贴纸"""
    probe = ImageDraw.Draw(_new(8, 8))
    bbox = probe.textbbox((0, 0), text, font=font, stroke_width=bold)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    w, h = tw + pad_x * 2, th + pad_y * 2
    img = _new(w * K, h * K)
    d = ImageDraw.Draw(img)
    r = (radius if radius is not None else h / 2) * K
    d.rounded_rectangle([0, 0, w * K - 1, h * K - 1], radius=r, fill=bg + (255,),
                        outline=(border + (255,)) if border else None, width=int(2 * K) if border else 0)
    img = _down(img)
    ImageDraw.Draw(img).text((pad_x - bbox[0], pad_y - bbox[1]), text, font=font,
                             fill=fg + (255,), stroke_width=bold, stroke_fill=fg + (255,))
    return with_shadow(img, offset=(0, 4), blur=6, alpha=70) if shadow else img


# ---------- 贴画：手绘涂鸦 ----------
def doodle(kind="squiggle", size=120, color=(206, 138, 156), width=4.5, seed=3):
    """手绘线条涂鸦：squiggle 波浪线 / spiral 螺旋 / sparkle 闪光 / heart 手绘爱心"""
    rng = random.Random(seed)
    s = int(size * K)
    img = _new(s, s)
    d = ImageDraw.Draw(img)
    lw = max(1, int(width * K))

    def stroke(points):
        d.line(points, fill=color + (235,), width=lw, joint="curve")

    if kind == "squiggle":
        pts = []
        for i in range(60):
            x = s * 0.08 + s * 0.84 * i / 59
            y = s / 2 + math.sin(i / 59 * math.pi * 4) * s * 0.11 + rng.uniform(-1, 1) * K
            pts.append((x, y))
        stroke(pts)
    elif kind == "spiral":
        pts = []
        for i in range(140):
            a = i / 140 * math.pi * 4.4
            r = s * 0.07 + s * 0.36 * i / 140
            pts.append((s / 2 + r * math.cos(a), s / 2 + r * math.sin(a)))
        stroke(pts)
    elif kind == "sparkle":
        c = s / 2
        for deg, ln in ((0, 0.42), (90, 0.42), (45, 0.22), (135, 0.22)):
            a = math.radians(deg)
            L = s * ln
            stroke([(c - L * math.cos(a), c - L * math.sin(a)), (c + L * math.cos(a), c + L * math.sin(a))])
    elif kind == "heart":
        pts = heart_points(s / 2, s / 2 + s * 0.05, s * 0.40)
        pts = [(x + rng.uniform(-1.6, 1.6) * K, y + rng.uniform(-1.6, 1.6) * K) for x, y in pts]
        stroke(pts[: int(len(pts) * 0.96)])
    else:
        raise ValueError(f"未知涂鸦类型: {kind}")

    return _down(img)


# ---------- 贴画：礼盒（结尾用） ----------
def gift_box(size=300):
    s = int(size * K)
    img = _new(s, s)
    d = ImageDraw.Draw(img)
    body = (244, 158, 178, 255)
    lid = (232, 132, 158, 255)
    ribbon = (255, 242, 224, 255)

    # 盒身
    d.rounded_rectangle([s * 0.17, s * 0.42, s * 0.83, s * 0.88], radius=s * 0.04, fill=body)
    # 盒盖
    d.rounded_rectangle([s * 0.12, s * 0.29, s * 0.88, s * 0.45], radius=s * 0.04, fill=lid)
    # 丝带
    rw = s * 0.09
    d.rectangle([s / 2 - rw / 2, s * 0.29, s / 2 + rw / 2, s * 0.88], fill=ribbon)
    d.rectangle([s * 0.12, s * 0.345, s * 0.88, s * 0.395], fill=ribbon)
    # 蝴蝶结
    for sign in (-1, 1):
        cx = s / 2 + sign * s * 0.115
        d.ellipse([cx - s * 0.105, s * 0.13, cx + s * 0.105, s * 0.30], fill=ribbon)
        d.ellipse([cx - s * 0.05, s * 0.175, cx + s * 0.05, s * 0.255], fill=(250, 226, 204, 255))
    d.ellipse([s / 2 - s * 0.05, s * 0.19, s / 2 + s * 0.05, s * 0.29], fill=(255, 232, 208, 255))
    # 盒身高光
    d.rounded_rectangle([s * 0.20, s * 0.48, s * 0.26, s * 0.82], radius=s * 0.03, fill=(255, 255, 255, 60))

    # 白边（模切贴纸感）
    a = img.getchannel("A")
    dil = a.filter(ImageFilter.MaxFilter(int(6 * K) * 2 + 1)).filter(ImageFilter.GaussianBlur(K * 0.8))
    dil = dil.point(lambda v: 255 if v > 100 else 0)
    out = _new(s, s)
    out.putalpha(dil)
    out.paste((255, 255, 255, 255), (0, 0), dil)
    out.alpha_composite(img)
    return with_shadow(_down(out), offset=(0, 8), blur=12, alpha=85)


# ---------- 粒子素材 ----------
def soft_glow(diameter, color, strength=1.0):
    """柔光点"""
    s = max(6, int(diameter))
    img = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(img)
    c = s / 2
    d.ellipse([c - s * 0.16, c - s * 0.16, c + s * 0.16, c + s * 0.16], fill=int(255 * strength))
    d.ellipse([c - s * 0.32, c - s * 0.32, c + s * 0.32, c + s * 0.32], fill=int(140 * strength))
    img = img.filter(ImageFilter.GaussianBlur(s * 0.11))
    out = Image.new("RGBA", (s, s), color + (0,))
    out.putalpha(img)
    return out


def soft_heart(width, color):
    """粒子用的小心形（无白边）"""
    w = int(width) + 16
    img = _new(w * K, w * K)
    size = width * 17 / 32 * K
    ImageDraw.Draw(img).polygon(heart_points(w * K / 2, w * K / 2 + size * 0.08, size), fill=color + (255,))
    return _down(img).filter(ImageFilter.GaussianBlur(0.7))


def sparkle(size, color):
    """四芒星光"""
    s = int(size)
    img = _new(s * K, s * K)
    d = ImageDraw.Draw(img)
    c = s * K / 2
    d.ellipse([c - s * K * 0.46, c - s * K * 0.035, c + s * K * 0.46, c + s * K * 0.035], fill=color + (235,))
    d.ellipse([c - s * K * 0.035, c - s * K * 0.46, c + s * K * 0.035, c + s * K * 0.46], fill=color + (235,))
    r = s * K * 0.22
    for a in (math.pi / 4, 3 * math.pi / 4):
        dx, dy = r * math.cos(a), r * math.sin(a)
        d.line([(c - dx, c - dy), (c + dx, c + dy)], fill=color + (180,), width=max(1, int(s * K * 0.05)))
    d.ellipse([c - s * K * 0.08, c - s * K * 0.08, c + s * K * 0.08, c + s * K * 0.08], fill=(255, 255, 255, 255))
    return _down(img).filter(ImageFilter.GaussianBlur(0.6))


def ring(size, color, width=2):
    """上升气泡（圆环 + 高光弧）"""
    s = int(size) + 10
    img = _new(s * K, s * K)
    d = ImageDraw.Draw(img)
    d.ellipse([5 * K, 5 * K, (s - 5) * K, (s - 5) * K], outline=color + (210,), width=int(width * K))
    d.arc([5 * K, 5 * K, (s - 5) * K, (s - 5) * K], start=195, end=250, fill=(255, 255, 255, 240), width=int(width * K))
    return _down(img)
