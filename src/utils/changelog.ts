/**
 * 玩家视角的更新日志。
 *
 * 与仓库根目录的 `CHANGELOG.md` 是两回事：那份记录开发者可读的发布说明，这份只写玩家能感知的变化，
 * 会被打进产物、在首页的更新日志弹窗里展示。
 *
 * 维护方式：只在 `CHANGELOG_SOURCE` 追加玩家看得见的条目；版本号从 `package.json` 构建注入，
 * 每次上线按 SemVer 更新 package.json。日期写 YYMMDD；每条改动控制在 15 字以内。
 */

export interface ChangelogEntry {
  /** 日期，YYMMDD */
  date: string;
  /** 当天玩家能感知的改动，每条不超过 15 字 */
  items: string[];
}

/** 本地存储键：记住玩家已经看过哪组更新日志 */
const SEEN_VERSION_STORAGE_KEY = 'th1980s:changelog-seen-version';

/** 按时间从早到晚排列，新条目追加在末尾 */
const CHANGELOG_SOURCE: ReadonlyArray<{ date: string; items: readonly string[] }> = [
  { date: '260707', items: ['游戏首次上线'] },
  { date: '260709', items: ['修复签到积分被覆盖'] },
  { date: '260913', items: ['底层重构，无界面变化'] },
  {
    date: '260920',
    items: ['界面扁平化改版', '新增天气场景横幅', '本地文生图上线', '封面加入场动画', '封面背景音乐上线'],
  },
  {
    date: '260921',
    items: ['正文显示区域加宽', '插图可放大查看', '音乐开关与音量记忆', '修复世界书条目丢失'],
  },
  {
    date: '260922',
    items: ['新增阶段总结归档', '生图节点识别更准', '首页可挑存档继续游戏', '修复世界书重复注入'],
  },
  {
    date: '260923',
    items: ['主辅API合并为API池', '修复存档被撑爆风险', '预设库体积大幅缩小'],
  },
  {
    date: '260924',
    items: ['存档迁移到本地数据库', '修复预设更新不生效', '重置游戏改名回到首页'],
  },
  { date: '260925', items: ['生图新增云端后端', '正文插图可折叠'] },
  { date: '260926', items: ['新增上下文裁剪设置', '画风预置改为分组', '生图种子可固定复现'] },
  { date: '260927', items: ['更新日志弹窗上线'] },
  {
    date: '260928',
    items: [
      '生图支持自动出图',
      '出图可随时放弃',
      '修复插图卡在生成中',
      '编辑消息可改小总结',
      '修复正文标签丢失',
      '变量更新失败可重试',
    ],
  },
  {
    date: '260929',
    items: [
      'API 配置可一键复制',
      '变量更新失败自动换API',
      '面板与按钮样式统一',
      'API 首字超时可中断',
      '修复引号导致文字变色',
      '修复面板顶部样式',
      '每回合自动存档',
      '移除顶栏存档按钮',
    ],
  },
  {
    date: '261001',
    items: ['调试页可回看失败请求', '出图遇限流自动重试', '变量更新报错可定位'],
  },
  {
    date: '261002',
    items: ['新增NPC不再撞编号', '补丁报错提示更准确'],
  },
  {
    date: '261005',
    items: ['抽奖不再推进剧情', '抽奖失败可重来', '抽奖可单独配 API', '回滚时积分一起退回'],
  },
  { date: '261006', items: ['抽奖物品贴合当前场景'] },
  {
    date: '261009',
    items: ['正文支持多候选页翻页', '新增审稿与改稿功能', '输入框支持快捷手势', '场景横幅排版微调'],
  },
  {
    date: '261010',
    items: ['长剧情关键旧事精准唤醒', 'NPC深层羁绊不随楼层遗忘', '长跑团上下文加载大幅提速'],
  },
  {
    date: '261011',
    items: ['修复存档偶尔打不开', '修复存档保存后不见', '启动自动修复存档'],
  },
  { date: '261012', items: ['修复更新日志弹窗闪烁', '接口跨域自动中转上线'] },
  { date: '261013', items: ['地图功能上线', '修复地图图标不显示'] },
  {
    date: '261016',
    items: [
      '增加 AI 请求完成后提示音',
      '变量更新入口移到回复卡片',
      '回到首页与全屏移到横幅右上角',
      'AI 生成页允许先说再交 JSON',
      '买完东西发送不再回档',
    ],
  },
  {
    date: '261017',
    items: ['骰子游戏加目标档位与道具', '世界书可导入酒馆世界书'],
  },
  {
    date: '261020',
    items: ['首页极光、光束、雾气实时渲染', '开场与进入游戏的转场重做'],
  },
  {
    date: '261023',
    items: ['生图可识别复杂工作流', '覆盖尺寸对选择器生效', '生图负向词可写入'],
  },
  {
    date: '261028',
    items: ['系统世界书条目正文可改', '改错可一键恢复内置原文', '清空即不发送该条目', '修复更新日志弹窗闪烁'],
  },
  {
    date: '261110',
    items: ['新增界面渲染层数设置', '千楼存档输入不再卡', '开档加载大幅提速'],
  },
  {
    date: '261126',
    items: ['发送栏新增正文要求附注框', '发送栏新增变量要求附注框', '发送链路列表标题正常显示'],
  },
  {
    date: '261127',
    items: ['附注要求随楼层保存进存档', '发送后附注框自动清空', '楼层上可查看修改附注'],
  },
  {
    date: '261129',
    items: [
      '主回复完成即可打字选选项，不必等变量更新',
      '生成中按回车不再中断回复，停止请点按钮',
      '生图提示词与思维链不再发给 AI',
      '打开选项后自行发送，选项面板会自动收起',
      '生图中刷新页面不再卡住，可重新生成',
      '生图提示词可选中文或英文',
      '编辑长回复时打字不再跳到顶部',
    ],
  },
  { date: '261201', items: ['修复骰子AI高分局过早存分'] },
  { date: '261202', items: ['修复骰子重开串局加分'] },
  { date: '261205', items: ['修复角标重复计数', '已读与删除后角标同步', '读档不再产生旧内容提醒'] },
  { date: '261206', items: ['提示词不再带已完成待办', '人物面板显示人数与上限'] },
  {
    date: '261209',
    items: ['正文技能与物品发送可选', '裁剪不影响技能物品增减', '技能物品选项说明更清楚'],
  },
  { date: '261210', items: ['收紧变量描述长度'] },
  { date: '261212', items: ['更换首页封面', '封面等比缩放，留白显示黑色'] },
  {
    date: '261213',
    items: [
      'AI开局新增API设置入口',
      '设置页分组与控件对齐',
      '说明集中到分组标题',
      'API列表可折叠',
      '修复当前快照消息数',
      '提醒音加长并可试听',
      '修复官方NAI出图失败',
      '修复切换官方NAI时采样参数错配',
      '生图参数分渠道保存并校正旧值',
      'NAI提示词可编辑尺寸可自定',
      '500 错误不再自动重试',
      '支持NanoBanana 3',
      '主 API 支持 MMSP',
      '修复图片预览遮挡与缩放',
    ],
  },
];

/** 全部更新日志，最新在最前 */
export function getChangelogEntries(): ChangelogEntry[] {
  return CHANGELOG_SOURCE.map(entry => ({
    date: entry.date,
    items: [...entry.items],
  })).reverse();
}

/** 当前发布版本，源自 package.json */
export function getCurrentVersion(): string {
  return __APP_VERSION__;
}

/** 最新玩家日志内容标记：同日追加文案也能识别，不因纯内部 SemVer 更新而重弹 */
function getCurrentChangelogMarker(): string {
  const latest = CHANGELOG_SOURCE[CHANGELOG_SOURCE.length - 1];
  return latest ? JSON.stringify([latest.date, latest.items]) : '';
}

/**
 * 是否该弹更新日志：最新玩家日志内容没看过才弹。
 * 本地存储读不到（隐私模式等）时按「该弹」处理，宁可多弹一次也别漏掉新版本说明。
 */
export function shouldShowChangelog(): boolean {
  try {
    return localStorage.getItem(SEEN_VERSION_STORAGE_KEY) !== getCurrentChangelogMarker();
  } catch {
    return true;
  }
}

/** 记下玩家已看过最新更新日志，下次打开不再弹 */
export function markChangelogSeen(): void {
  try {
    localStorage.setItem(SEEN_VERSION_STORAGE_KEY, getCurrentChangelogMarker());
  } catch {
    // 本地存储不可用时静默跳过：下次打开再弹一次而已，不影响游戏
  }
}
