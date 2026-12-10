/**
 * 应用全局配置（换Agent不用翻代码改，改这里就行）
 */

// 应用基础信息
export const APP_INFO = {
  name: '情侣时光',
  slogan: '记录我们的每一个小确幸',
  version: '0.1.0',
}

// 默认背景图（未自定义前显示的占位图）
export const DEFAULT_BACKGROUND = {
  // 温馨渐变占位（后续可替换为真实图片 URL）
  cssGradient: 'linear-gradient(135deg, #FFD6E0 0%, #E6D9F2 50%, #D6F5E3 100%)',
  // 默认显示的小图标/装饰
  decorEmoji: '💞',
}

// 邀请码配置
export const INVITE_CODE = {
  length: 6,          // 邀请码长度
  expiresDays: 7,     // 有效期（天）
}

// 时间格式（显示用）
export const DATE_FORMAT = {
  full: 'YYYY-MM-DD HH:mm',
  date: 'YYYY-MM-DD',
  time: 'HH:mm',
}

// 主题色（Tailwind 里定义过了，这里留个 JS 变量引用）
export const THEME_COLORS = {
  primary: '#FF9FB5',      // 深玫瑰 - 主按钮
  secondary: '#B8A0D9',    // 深紫 - 次强调
  bg: '#FFF8F3',           // 奶油白 - 背景
  text: '#3D3A45',         // 主文字
}

// 存储键名（localStorage 用）
export const STORAGE_KEYS = {
  session: 'love-tracker:session',
  coupleId: 'love-tracker:couple-id',
  userProfile: 'love-tracker:user-profile',
}
