# -*- coding: utf-8 -*-
"""
一周年回顾视频 · 全部可编辑配置
====================================
改这一个文件就能调整：文案、照片对应关系、配色、时长、贴画、输出尺寸。

用法（在本目录下）：
  python render.py --preview              # 先出每个分镜的预览图 + 联系表（out/preview/）
  python render.py                        # 渲染成片到 public/gift/our-year.mp4
  python render.py --range 0 6 --out out/test.mp4   # 只渲染前 6 秒做测试
  python mux_bgm.py --audio 你的音乐.mp3   # 把背景音乐合进成片

照片放在 photos/ 目录，文件名与下面 SCENES 里的 "photo" 对应。
换照片：改对应分镜的 "photo" 文件名即可；改文案：改 "caption" / "sub"。
"""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PHOTO_DIR = BASE_DIR / "photos"
OUT_DIR = BASE_DIR / "out"
PREVIEW_DIR = OUT_DIR / "preview"

# 成片默认输出到前端 public/gift/，H5 页面直接引用这个文件
VIDEO_OUT = BASE_DIR.parent.parent / "public" / "gift" / "our-year.mp4"

# ---------- 画布（竖屏） ----------
W, H, FPS = 1080, 1920, 30

# ---------- 配色（奶油白 / 玫瑰粉 / 薰衣草紫 / 薄荷绿 / 蜜桃） ----------
CREAM = (255, 248, 243)
ROSE = (250, 214, 220)
LAVENDER = (232, 220, 246)
MINT = (214, 240, 228)
PEACH = (255, 230, 208)

# 光晕色（比背景略饱和一点）
GLOW_ROSE = (246, 196, 208)
GLOW_LAVENDER = (214, 196, 240)
GLOW_MINT = (190, 230, 214)
GLOW_PEACH = (252, 214, 186)

# 文字色
TEXT_DEEP = (166, 92, 110)    # 标题
TEXT_MAIN = (176, 104, 120)   # 字幕主行
TEXT_SUB = (186, 132, 144)    # 字幕副行

# 贴画配色
HEART_COLORS = [(240, 150, 172), (246, 178, 196), (226, 168, 208)]
STAR_COLORS = [(250, 214, 130), (252, 224, 160), (244, 200, 140)]
DOT_COLORS = [(176, 220, 200), (206, 186, 236), (248, 186, 200), (252, 222, 170)]
DOODLE_COLORS = [(206, 138, 156), (150, 128, 196), (110, 172, 152)]
TAPE_COLORS = {
    "peach": (255, 224, 186),
    "rose": (250, 200, 210),
    "mint": (200, 234, 216),
    "lavender": (220, 206, 244),
}

# ---------- 时间参数 ----------
PHOTO_DURATION = 4.4   # 每张照片分镜的时长（秒）
CARD_CENTER_Y = 0.523  # 拍立得卡片中心在画面中的高度比例（卡片+上方贴纸整体垂直居中）

# ---------- 分镜 ----------
# type: "title" 片头 / "photo" 照片分镜 / "ending" 结尾
# colors: (色1, 色2) 背景流动渐变；glow: 光晕色；angle: 渐变基准角度
# particles: 各类粒子的强度 0~1（dot 光点 / heart 心形 / sparkle 星光 / bubble 上升气泡）
# stickers: 画面四周的贴画（heart 爱心 / star 星星 / dot 圆点 / doodle:xxx 手绘涂鸦）
# tape: 胶带颜色；tilt: 拍立得倾斜角度（度）
SCENES = [
    # ================= 片头 =================
    {
        "type": "title",
        "duration": 5.0,
        "tag": "XY & ZYF",
        "title": "我们的这一年",
        "subtitle": "2026 · 献给最爱的你",
        "colors": (CREAM, ROSE),
        "glow": GLOW_ROSE,
        "angle": -0.6,
        "particles": {"dot": 1.0, "heart": 0.5, "sparkle": 0.6},
        "stickers": ["heart", "heart", "star", "star", "dot", "dot", "dot", "doodle:sparkle", "doodle:squiggle"],
        "reserved": (110, 690, 970, 1190),   # 贴画避开的中央文字区域
    },

    # ================= 1.1 秦皇岛跨年 =================
    {
        "type": "photo",
        "photo": "p01.jpg",          # 沙滩上写的「2026 XY&ZYF」
        "date": "1.1",
        "tag": "秦皇岛",
        "caption": "我们一起去了秦皇岛跨年",
        "sub": "在沙滩上写下我们的 2026",
        "colors": (MINT, CREAM),
        "glow": GLOW_MINT,
        "angle": -0.9,
        "particles": {"bubble": 0.8, "dot": 0.5, "sparkle": 0.3},
        "tape": "peach",
        "tilt": -2.6,
        "stickers": ["doodle:sparkle", "star", "dot", "dot", "heart", "doodle:squiggle"],
    },
    {
        "type": "photo",
        "photo": "p02.jpg",          # 城墙下的小宝
        "date": "1.1",
        "tag": "跨年",
        "caption": "开启了我们的 2026",
        "sub": "新年的第一天，身边是你",
        "colors": (CREAM, PEACH),
        "glow": GLOW_PEACH,
        "angle": -0.4,
        "particles": {"dot": 0.6, "heart": 0.4, "sparkle": 0.3},
        "tape": "rose",
        "tilt": 2.2,
        "stickers": ["heart", "star", "dot", "dot", "doodle:heart", "doodle:sparkle"],
    },

    # ================= 1.30 健身 =================
    {
        "type": "photo",
        "photo": "p03.jpg",          # 健身房
        "date": "1.30",
        "tag": "健身",
        "caption": "小宝在积极地健身",
        "sub": "用力的小表情，也超可爱",
        "colors": (MINT, CREAM),
        "glow": GLOW_MINT,
        "angle": -0.7,
        "particles": {"dot": 0.7, "sparkle": 0.4, "bubble": 0.3},
        "tape": "mint",
        "tilt": -1.8,
        "stickers": ["star", "star", "dot", "dot", "doodle:spiral", "doodle:sparkle"],
    },

    # ================= 2.27 杭州 =================
    {
        "type": "photo",
        "photo": "p04.jpg",          # 汉服自拍
        "date": "2.27",
        "tag": "杭州",
        "caption": "貌美的小宝和我一起去了杭州",
        "sub": "还在不断地勾引我",
        "colors": (ROSE, LAVENDER),
        "glow": GLOW_ROSE,
        "angle": -0.5,
        "particles": {"heart": 0.7, "sparkle": 0.5, "dot": 0.3},
        "tape": "lavender",
        "tilt": 2.8,
        "stickers": ["heart", "heart", "dot", "dot", "doodle:heart", "doodle:squiggle"],
    },
    {
        "type": "photo",
        "photo": "p05.jpg",          # 汉服湖边写真
        "date": "2.27",
        "tag": "杭州",
        "caption": "汉服小宝，绝美",
        "sub": "湖边的风都变温柔了",
        "colors": (LAVENDER, MINT),
        "glow": GLOW_LAVENDER,
        "angle": -0.8,
        "particles": {"sparkle": 0.6, "dot": 0.5, "heart": 0.4},
        "tape": "mint",
        "tilt": -2.4,
        "stickers": ["doodle:sparkle", "star", "dot", "dot", "heart", "doodle:squiggle"],
    },

    # ================= 4.4 生日 + 600 天 =================
    {
        "type": "photo",
        "photo": "p06.jpg",          # 长寿面
        "date": "4.4",
        "tag": "600 天",
        "caption": "恰逢我的生日和 600 天",
        "sub": "小宝下了一碗超绝美味的长寿面",
        "colors": (PEACH, CREAM),
        "glow": GLOW_PEACH,
        "angle": -0.3,
        "particles": {"dot": 0.6, "heart": 0.4, "bubble": 0.3},
        "tape": "peach",
        "tilt": 1.8,
        "stickers": ["heart", "star", "dot", "dot", "doodle:spiral", "doodle:sparkle"],
    },
    {
        "type": "photo",
        "photo": "p07.jpg",          # 「600」蛋糕
        "date": "4.4",
        "tag": "生日",
        "caption": "写着 600 的蛋糕",
        "sub": "生日和 600 天，一起庆祝",
        "colors": (ROSE, CREAM),
        "glow": GLOW_ROSE,
        "angle": -0.6,
        "particles": {"heart": 0.8, "sparkle": 0.4, "dot": 0.3},
        "tape": "rose",
        "tilt": -2.8,
        "stickers": ["heart", "heart", "star", "dot", "dot", "doodle:heart"],
    },

    # ================= 4.25 演唱会 =================
    {
        "type": "photo",
        "photo": "p08.jpg",          # 演唱会自拍
        "date": "4.25",
        "tag": "演唱会",
        "caption": "纯妹妹！",
        "sub": "和你一起看的演唱会",
        "colors": (LAVENDER, ROSE),
        "glow": GLOW_LAVENDER,
        "angle": -0.9,
        "particles": {"sparkle": 0.9, "dot": 0.5, "heart": 0.3},
        "tape": "lavender",
        "tilt": 2.4,
        "stickers": ["star", "star", "doodle:sparkle", "doodle:sparkle", "dot", "dot"],
    },
    {
        "type": "photo",
        "photo": "p09.jpg",          # 演唱会舞台
        "date": "4.25",
        "tag": "演唱会",
        "caption": "舞台上的光",
        "sub": "都不及你眼里的光",
        "colors": (LAVENDER, PEACH),
        "glow": GLOW_LAVENDER,
        "angle": -0.5,
        "particles": {"sparkle": 1.0, "dot": 0.6, "bubble": 0.2},
        "tape": "peach",
        "tilt": -2.0,
        "stickers": ["star", "doodle:sparkle", "doodle:spiral", "dot", "dot", "heart"],
    },

    # ================= 5.16 小宝生日 =================
    {
        "type": "photo",
        "photo": "p10.jpg",          # 江边白裙
        "date": "5.16",
        "tag": "生日",
        "caption": "小宝生日，绝美穿搭",
        "sub": "生日快乐，我的小宝",
        "colors": (ROSE, CREAM),
        "glow": GLOW_ROSE,
        "angle": -0.7,
        "particles": {"heart": 0.7, "sparkle": 0.6, "dot": 0.3},
        "tape": "rose",
        "tilt": 2.6,
        "stickers": ["heart", "heart", "star", "dot", "dot", "doodle:heart", "doodle:sparkle"],
    },

    # ================= 7.19 应援 =================
    {
        "type": "photo",
        "photo": "p11.jpg",          # 两根应援棒
        "date": "7.19",
        "tag": "应援",
        "caption": "纯梅梅 double！",
        "sub": "两根应援棒，一整晚的快乐",
        "colors": (LAVENDER, MINT),
        "glow": GLOW_LAVENDER,
        "angle": -0.4,
        "particles": {"sparkle": 0.9, "bubble": 0.4, "dot": 0.4},
        "tape": "mint",
        "tilt": -2.2,
        "stickers": ["star", "star", "doodle:sparkle", "dot", "dot", "doodle:squiggle"],
    },

    # ================= 7.21 迪士尼（照片待替换） =================
    {
        "type": "photo",
        "photo": "p12.jpg",          # 目前是「两人抱猫」，有迪士尼照片后替换文件即可
        "date": "7.21",
        "tag": "迪士尼",
        "caption": "迪士尼，我们来啦",
        "sub": "和你一起，去哪儿都开心",
        "colors": (PEACH, ROSE),
        "glow": GLOW_PEACH,
        "angle": -0.8,
        "particles": {"heart": 0.6, "dot": 0.5, "sparkle": 0.4},
        "tape": "peach",
        "tilt": 1.6,
        "stickers": ["heart", "star", "dot", "dot", "doodle:sparkle", "doodle:heart"],
    },

    # ================= 8.18 两周年 =================
    {
        "type": "photo",
        "photo": "p13.jpg",          # 「2」字蜡烛蛋糕
        "date": "8.18",
        "tag": "两周年",
        "caption": "我们两年啦",
        "sub": "蛋糕上的 2，是一起走过的日子",
        "colors": (ROSE, LAVENDER),
        "glow": GLOW_ROSE,
        "angle": -0.6,
        "particles": {"heart": 0.9, "sparkle": 0.5, "dot": 0.3},
        "tape": "rose",
        "tilt": -2.6,
        "stickers": ["heart", "heart", "star", "dot", "dot", "doodle:heart"],
    },
    {
        "type": "photo",
        "photo": "p14.jpg",          # 双手比心
        "date": "8.18",
        "tag": "两周年",
        "caption": "两年啦",
        "sub": "比个心，继续往下走",
        "colors": (LAVENDER, ROSE),
        "glow": GLOW_LAVENDER,
        "angle": -0.9,
        "particles": {"heart": 1.0, "sparkle": 0.5, "dot": 0.3},
        "tape": "lavender",
        "tilt": 2.0,
        "stickers": ["heart", "heart", "doodle:heart", "doodle:sparkle", "dot", "dot"],
    },

    # ================= 9.13 日常 =================
    {
        "type": "photo",
        "photo": "p15.jpg",          # 床上的小宝
        "date": "9.13",
        "tag": "早晨",
        "caption": "怎么小宝醒了，我还在睡觉",
        "sub": "被逮住的早晨",
        "colors": (CREAM, LAVENDER),
        "glow": GLOW_LAVENDER,
        "angle": -0.5,
        "particles": {"dot": 0.4, "bubble": 0.5, "sparkle": 0.3},
        "tape": "mint",
        "tilt": -1.8,
        "stickers": ["doodle:spiral", "dot", "dot", "star", "doodle:sparkle"],
    },

    # ================= 11.14 作业 =================
    {
        "type": "photo",
        "photo": "p16.jpg",          # 作业
        "date": "11.14",
        "tag": "作业",
        "caption": "可恶繁琐的作业",
        "sub": "写不完，根本写不完",
        "colors": (MINT, PEACH),
        "glow": GLOW_MINT,
        "angle": -0.7,
        "particles": {"dot": 0.5, "sparkle": 0.3, "bubble": 0.3},
        "tape": "peach",
        "tilt": 2.4,
        "stickers": ["doodle:squiggle", "doodle:spiral", "dot", "dot", "star"],
    },

    # ================= 12.19 卡片 =================
    {
        "type": "photo",
        "photo": "p17.jpg",          # 手写卡片
        "date": "12.19",
        "tag": "卡片",
        "caption": "dear 艺凡",
        "sub": "12.19 · 一张写给你的卡片",
        "colors": (CREAM, ROSE),
        "glow": GLOW_ROSE,
        "angle": -0.4,
        "particles": {"heart": 0.8, "sparkle": 0.5, "dot": 0.3},
        "tape": "rose",
        "tilt": -2.2,
        "stickers": ["heart", "heart", "doodle:heart", "star", "dot", "dot"],
    },

    # ================= 结尾（引出抽奖） =================
    {
        "type": "ending",
        "duration": 8.5,
        # (文字, 字号, 颜色, 中心 y, 入场开始时间, 描边加粗)
        "lines": [
            ("这一年，谢谢你一直在", 62, TEXT_MAIN, 640, 0.5, 1),
            ("新年快乐，小宝", 100, TEXT_DEEP, 810, 1.9, 3),
            ("还有一份新年礼物，等你开启", 46, TEXT_SUB, 1450, 4.3, 0),
        ],
        "gift_at": 3.4,      # 礼盒贴画入场时间
        "gift_y": 1150,      # 礼盒中心 y
        "colors": (CREAM, ROSE),
        "glow": GLOW_ROSE,
        "angle": -0.6,
        "particles": {"heart": 1.0, "sparkle": 0.7, "dot": 0.5},
        "stickers": ["heart", "heart", "star", "star", "dot", "dot", "doodle:sparkle", "doodle:heart"],
        "reserved": (110, 520, 970, 1540),
    },
]
