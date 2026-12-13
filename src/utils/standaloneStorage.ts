/**
 * 本地存储层：IndexedDB 为主，localStorage 为降级。
 *
 * ## 为什么要有这一层
 *
 * localStorage 只有 5MB，而且写入失败是**同步抛错**。本仓会把整局的楼层快照、
 * 调试记录、世界书条目全放进本地存储，实测聊一回合就能吃掉六成配额，
 * 再聊一两回合必然触顶 —— 表现为存档失败、数据悄悄丢。IndexedDB 配额按磁盘比例给
 * （通常几百 MB 起），是这类数据的正确归宿。
 *
 * ## 两个关键设计
 *
 * **1. 启动时一次性搬完，之后不再碰 localStorage。**
 * 迁移发生在应用挂载之前（见 `src/index.ts`），搬完即删旧副本。
 * 放在启动时做的代价是首屏要等一次异步 IO，但换来的是：运行期所有读写语义不变，
 * 不需要把整条调用链都改成异步。
 *
 * **2. 小数据进内存缓存，读接口保持同步。**
 * 会话、消息、统计变量、存档索引都是「小但读得极频繁」的数据 —— 启动时一次性读进内存，
 * 之后同步读缓存、写时同步更新缓存并异步落盘。
 * 这样 `loadStandaloneRuntimeSession()` 这类被 store 初始化和 computed 调用的函数
 * **不需要改签名**，避免异步传染到整棵组件树（Vue 的 computed 不能 await）。
 *
 * 存档载荷（单个可达数 MB）不进缓存，走 `readLargeAsync` / `writeLargeAsync` 按需读写。
 *
 * ## 降级
 *
 * 无痕模式、隐私设置禁用 IndexedDB 时（Safari 无痕尤其典型），
 * 整体退回 localStorage 路径 —— 容量还是 5MB，但功能不中断、数据不丢。
 */

import {
  StorageQuotaError,
  StorageUnavailableError,
  closeStandaloneDatabase,
  idbApplyBatch,
  idbDelete,
  idbGet,
  idbKeys,
  idbSet,
  isIndexedDbSupported,
  type IdbBatchOperation,
} from './standaloneIndexedDb';

/**
 * 需要搬进 IndexedDB 的固定 key。
 *
 * 🔴 这些字符串同时也是各模块的存储 key，改动会丢老用户数据，不要动。
 */
const MIGRATED_FIXED_KEYS = [
  'th1980s:standalone-runtime-session',
  'th1980s:standalone-runtime-messages',
  'th1980s:standalone-stat-data',
  'th1980s:standalone-archive-index',
  'th1980s:standalone-tavern-preset-library',
  // 老格式的单份导入预设：读一次并进库里，之后被删掉
  'th1980s:standalone-tavern-preset-override',
  // 「已裁剪过」标记：不同步读写的话每次启动都会重裁一遍
  'th1980s:standalone-tavern-preset-library-slimmed',
  // AI 调试页「失败的请求」留档（不绑会话，只留最近 20 条）
  'th1980s:standalone-ai-debug-failures',
  // 本机最近的回复追踪，单独滚动保留，不随存档打包。
  'th1980s:standalone-ai-debug-history',
] as const;

/**
 * 存档载荷是「一个存档一个 key」，前缀匹配扫描。
 * 这些是最大块的数据，也正是当初把 localStorage 撑爆的元凶。
 */
const MIGRATED_KEY_PREFIXES = ['th1980s:standalone-archive:'] as const;

/** 走内存缓存的 key —— 小且读得频繁。存档载荷不在其中。 */
const CACHED_KEY_SET = new Set<string>(MIGRATED_FIXED_KEYS);

type StorageMode = 'indexeddb' | 'localstorage' | 'uninitialized';

let storageMode: StorageMode = 'uninitialized';

/** 小数据的内存副本。IndexedDB 模式下所有同步读都打在这里。 */
const memoryCache = new Map<string, unknown>();

/** 迁移统计，供排障与自检用。 */
export interface StandaloneStorageMigrationReport {
  mode: StorageMode;
  migratedKeys: string[];
  failedKeys: string[];
  /** 迁移完成后是否清掉了 localStorage 里的旧副本 */
  clearedLocalCopies: boolean;
}

let lastMigrationReport: StandaloneStorageMigrationReport = {
  mode: 'uninitialized',
  migratedKeys: [],
  failedKeys: [],
  clearedLocalCopies: false,
};

export function getStandaloneStorageMigrationReport(): StandaloneStorageMigrationReport {
  return {
    ...lastMigrationReport,
    migratedKeys: [...lastMigrationReport.migratedKeys],
    failedKeys: [...lastMigrationReport.failedKeys],
  };
}

export function getStandaloneStorageMode(): StorageMode {
  return storageMode;
}

/* ------------------------------------------------------------------ *
 * localStorage 访问垫片
 *
 * 🔴 这里一律用裸 `localStorage`，**不要写成 `window.localStorage`**。
 * 浏览器里两者等价，但非浏览器环境（单元测试的替身）只往 `globalThis` 上挂了
 * `localStorage`，`window` 替身里没有这个属性 —— 写成 `window.localStorage`
 * 会拿到 undefined，而下面的 try/catch 会把 TypeError 一起吞掉，
 * 表现成「读永远是空、写永远失败」，页面里完全看不出来。
 * ------------------------------------------------------------------ */

function safeLocalGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeLocalRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // 删不掉不影响正确性：读取已经以 IndexedDB 为准
  }
}

/** 枚举 localStorage 里所有匹配这些前缀的 key。 */
function collectLocalKeysByPrefix(): string[] {
  const matched: string[] = [];

  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && MIGRATED_KEY_PREFIXES.some(prefix => key.startsWith(prefix))) {
        matched.push(key);
      }
    }
  } catch {
    // localStorage 整个不可用时当作没有旧数据
  }

  return matched;
}

/* ------------------------------------------------------------------ *
 * 初始化与迁移
 * ------------------------------------------------------------------ */

/**
 * 启动时调用一次，必须在应用挂载、任何 store 初始化之前 await 完成。
 *
 * 顺序：打开数据库 → 逐个 key 判断「搬」还是「读」→ 填充内存缓存 → 删旧副本。
 * 单个 key 搬家失败不影响其他 key，也不会让启动中断 —— 失败的那个留在 localStorage 里继续可用。
 */
export async function initializeStandaloneStorage(): Promise<StandaloneStorageMigrationReport> {
  if (storageMode !== 'uninitialized') {
    return getStandaloneStorageMigrationReport();
  }

  if (!isIndexedDbSupported()) {
    storageMode = 'localstorage';
    lastMigrationReport = { mode: 'localstorage', migratedKeys: [], failedKeys: [], clearedLocalCopies: false };
    console.warn('[Storage] 当前环境不支持 IndexedDB，继续使用 localStorage（容量仍为 5MB）');
    return getStandaloneStorageMigrationReport();
  }

  const migratedKeys: string[] = [];
  const failedKeys: string[] = [];

  try {
    // 先探一次连接。Safari 无痕模式下 indexedDB 存在但 open 会失败，
    // 这里失败就整体降级，不要等到用户存档时才发现。
    await idbKeys();
  } catch (error) {
    storageMode = 'localstorage';
    lastMigrationReport = { mode: 'localstorage', migratedKeys: [], failedKeys: [], clearedLocalCopies: false };
    console.warn('[Storage] IndexedDB 打不开，继续使用 localStorage:', error);
    return getStandaloneStorageMigrationReport();
  }

  storageMode = 'indexeddb';

  const allKeys = [...MIGRATED_FIXED_KEYS, ...collectLocalKeysByPrefix()];

  for (const key of allKeys) {
    try {
      const moved = await migrateOneKey(key);
      if (moved) {
        migratedKeys.push(key);
      }

      // 不管是不是刚搬的，缓存型 key 都要读进内存。
      if (CACHED_KEY_SET.has(key)) {
        const cached = await idbGet(key);
        if (cached !== null) {
          memoryCache.set(key, cached);
        }
      }
    } catch (error) {
      failedKeys.push(key);
      console.warn(`[Storage] ${key} 迁移失败，该 key 继续留在 localStorage:`, error);

      // 搬不进去就让它继续走 localStorage，至少这次会话功能不中断。
      if (CACHED_KEY_SET.has(key)) {
        const raw = safeLocalGet(key);
        if (raw !== null) {
          try {
            memoryCache.set(key, JSON.parse(raw));
          } catch {
            // 老数据不是合法 JSON，当作不存在
          }
        }
      }
    }
  }

  const clearedLocalCopies = failedKeys.length === 0;

  lastMigrationReport = {
    mode: storageMode,
    migratedKeys,
    failedKeys,
    clearedLocalCopies,
  };

  if (migratedKeys.length > 0) {
    console.info(`[Storage] 已把 ${migratedKeys.length} 个 key 迁移到 IndexedDB`, {
      keys: migratedKeys,
      failed: failedKeys,
    });
  }

  // 不 await：申请持久化的快慢取决于浏览器，不该拖住应用挂载。
  void requestPersistentStorage();

  return getStandaloneStorageMigrationReport();
}

/**
 * 申请持久化存储。
 *
 * 容量变大不等于更不容易丢：localStorage 满了只是拒绝写入、不动已有数据，
 * 而 IndexedDB 在磁盘压力下**可能被整体回收**。这个 API 只是「申请」，
 * 浏览器可以拒绝（Firefox 会弹权限、Safari 通常直接拒），所以：
 *
 * - 失败一律忽略，只记一条日志，不影响任何功能；
 * - 拿到授权也不代表数据一定安全，导出存档仍是唯一可靠的备份手段。
 */
async function requestPersistentStorage(): Promise<void> {
  try {
    const storageManager = typeof navigator === 'undefined' ? undefined : navigator.storage;
    if (!storageManager?.persist) {
      return;
    }

    if (await storageManager.persisted?.()) {
      return;
    }

    const granted = await storageManager.persist();
    if (!granted) {
      console.info('[Storage] 浏览器未授予持久化存储，数据在磁盘压力下仍可能被回收');
    }
  } catch (error) {
    console.info('[Storage] 申请持久化存储失败（不影响功能）:', error);
  }
}

/**
 * 搬一个 key：IndexedDB 已有就以它为准；否则从 localStorage 读出来写进去。
 *
 * 🔴 先写成功再删源。写失败时保持原样，调用方继续读 localStorage，不会丢数据。
 */
async function migrateOneKey(key: string): Promise<boolean> {
  const existing = await idbGet(key);
  if (existing !== null) {
    // 已经搬过了。这里**不能**顺手把 localStorage 副本删掉 ——
    // 它可能是上次落盘失败时兜底写下的、比 IndexedDB 里更新的数据。
    // 只有确认 IndexedDB 里是本次会话刚写成功的最新值，才轮得到清理，
    // 而那由 writeStorageSync / removeStorageSync 负责，不归迁移管。
    return false;
  }

  const raw = safeLocalGet(key);
  if (raw === null) {
    return false;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.warn(`[Storage] ${key} 不是合法 JSON，已跳过迁移:`, error);
    return false;
  }

  await idbSet(key, parsed);
  safeLocalRemove(key);
  return true;
}

/* ------------------------------------------------------------------ *
 * 同步读写（小数据，走内存缓存）
 * ------------------------------------------------------------------ */

/** 开发期标记：生产构建时被 DefinePlugin 折叠成 false，整段自检会被摇掉。 */
declare const __STANDALONE_DEV__: boolean | undefined;

function isDevelopmentBuild(): boolean {
  try {
    return typeof __STANDALONE_DEV__ !== 'undefined' && __STANDALONE_DEV__ === true;
  } catch {
    return false;
  }
}

/**
 * 同步读一个小数据 key。
 *
 * IndexedDB 模式下读内存缓存 —— 缓存由 initializeStandaloneStorage() 在启动时填好。
 * 降级模式下直接读 localStorage。
 *
 * 返回 null 表示「没有这条数据」，与 localStorage.getItem 语义一致。
 *
 * 🔴 **只有进了缓存名单的 key 才有值。** 漏加名单不会报错，只会永远读到空 ——
 * 开发构建下这里会直接抛错，把静默失效变成显式失败。
 */
export function readStorageSync<T = unknown>(key: string): T | null {
  if (storageMode === 'indexeddb') {
    if (isDevelopmentBuild() && !CACHED_KEY_SET.has(key)) {
      throw new Error(
        `[Storage] ${key} 不在内存缓存名单里，同步读永远返回 null。` +
          `请把它加进 standaloneStorage.ts 的 MIGRATED_FIXED_KEYS。`,
      );
    }

    const cached = memoryCache.get(key);
    return cached === undefined ? null : (cached as T);
  }

  // 降级路径：indexeddb 不可用，或还没初始化（此时只能读 localStorage）
  const raw = safeLocalGet(key);
  if (raw === null) {
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`[Storage] ${key} 不是合法 JSON，已忽略:`, error);
    return null;
  }
}

/**
 * 同步写一个小数据 key：立即更新内存缓存，落盘异步进行。
 *
 * 调用方拿到的是「已生效」的语义，刷新后能否读回取决于落盘结果 ——
 * 落盘失败会打日志并尝试写 localStorage 兜底，不会静默丢数据。
 */
export function writeStorageSync(key: string, value: unknown): void {
  if (storageMode !== 'indexeddb') {
    // 降级模式：没得选，只能同步写 localStorage
    safeLocalSet(key, JSON.stringify(value));
    return;
  }

  memoryCache.set(key, value);

  void idbSet(key, value).catch(error => {
    handleWriteFailure(key, value, error);
  });
}

/** 删一个小数据 key：缓存和落盘一起清。 */
export function removeStorageSync(key: string): void {
  memoryCache.delete(key);

  if (storageMode !== 'indexeddb') {
    safeLocalRemove(key);
    return;
  }

  // 两边都删：IndexedDB 留着会让下次启动把已删数据读回来。
  safeLocalRemove(key);
  void idbDelete(key).catch(error => {
    console.warn(`[Storage] 删除 ${key} 失败:`, error);
  });
}

function handleWriteFailure(key: string, value: unknown, error: unknown): void {
  if (error instanceof StorageQuotaError) {
    console.error(`[Storage] ${key} 写入失败：IndexedDB 空间已满`);
  } else if (error instanceof StorageUnavailableError) {
    console.error(`[Storage] ${key} 写入失败：数据库当前不可用`, error);
  } else {
    console.error(`[Storage] ${key} 写入失败:`, error);
  }

  // 兜底：把这次改动写一份进 localStorage，至少保证数据还在磁盘上。
  // ⚠️ 这份兜底**不会自动生效**：IndexedDB 模式下，下次启动只从 IndexedDB
  // 填内存缓存，localStorage 里这份不会被读回。它只是「数据没丢」的保险，
  // 恢复要靠排障手段（比如清掉 IndexedDB 里对应的 key 再刷新）。
  // localStorage 同样可能写不进（配额也是 5MB），那这次改动就真的没落盘。
  const fallback = safeLocalSet(key, JSON.stringify(value));
  if (fallback) {
    console.warn(`[Storage] 已把 ${key} 兜底写入 localStorage（该副本不会被自动读回，仅保证数据不丢）`);
  } else {
    console.error(`[Storage] ${key} 兜底写入 localStorage 同样失败，这次改动未能持久化`);
  }
}

/**
 * 一次提交里的一步：写入某个 key，或删掉某个 key。
 *
 * `remove` 只用来删大块数据（存档正文），小数据的删除走 `removeStorageSync`。
 */
export type StandaloneStorageBatchOperation =
  { action: 'set'; key: string; value: unknown } | { action: 'remove'; key: string };

/**
 * 一次提交多笔改动（写入与删除混在一起），保证**要么都成、要么都不成**。
 *
 * 存档的「目录 + 正文」必须一起落盘：目录里有一行，正文就得在；正文在，目录里就得有那一行。
 * 分开写会留下两类坏状态 ——
 * 目录指向不存在的正文：列表里点开会报「未找到对应的本地存档」；
 * 正文没有目录：数据永远占着空间，列表里却看不见。
 *
 * 🔴 **内存缓存先同步更新，再落盘。** 顺序不能反，原因有两个：
 * 1. 同步读（存档列表）必须立刻看到新值，否则玩家删完存档列表还是旧的；
 * 2. 目录是「读出来改一改再写回去」的，读和写之间**不能有 await**，
 *    否则两次并发提交会各自基于同一份旧目录计算，后写的把那笔改动整个盖掉。
 *
 * 落盘失败时：内存缓存已经改了，而磁盘没落成 —— 这里打日志，并沿用既有的兜底
 * （把新数据写一份进 localStorage）。⚠️ 那份兜底不会被自动读回，只保证数据还在磁盘上。
 */
export async function commitStorageBatch(operations: StandaloneStorageBatchOperation[]): Promise<void> {
  if (operations.length === 0) {
    return;
  }

  // 1. 内存缓存先落到最新值（同步，中间不留 await）。
  for (const operation of operations) {
    if (!CACHED_KEY_SET.has(operation.key)) {
      continue;
    }

    if (operation.action === 'set') {
      memoryCache.set(operation.key, operation.value);
    } else {
      memoryCache.delete(operation.key);
    }
  }

  // 2. 降级模式没有事务可用，只能顺序执行 —— 语义与单笔读写保持一致。
  if (storageMode !== 'indexeddb') {
    for (const operation of operations) {
      if (operation.action === 'set') {
        // 🔴 写失败必须抛，不能吞：调用方（存档保存）要靠它判断这次到底成没成。
        // 以前这一步走 writeLargeAsync，配额满时是抛 StorageQuotaError 的。
        if (!safeLocalSet(operation.key, JSON.stringify(operation.value))) {
          throw new StorageQuotaError(`写入 ${operation.key} 失败：本地存储空间已满`);
        }
      } else {
        safeLocalRemove(operation.key);
      }
    }
    return;
  }

  // 3. IndexedDB：写入与删除放进同一个事务，等它真正提交。
  const idbOperations: IdbBatchOperation[] = operations.map(operation =>
    operation.action === 'set'
      ? { type: 'put', key: operation.key, value: operation.value }
      : { type: 'delete', key: operation.key },
  );

  try {
    await idbApplyBatch(idbOperations);
  } catch (error) {
    // 只有「写入」需要兜底 —— 删除失败等于什么都没删，磁盘仍是一致的旧状态，
    // 这时候再去动 localStorage 反而会把兜底副本搞成半套。
    for (const operation of operations) {
      if (operation.action === 'set') {
        handleWriteFailure(operation.key, operation.value, error);
      } else {
        console.warn(`[Storage] ${operation.key} 删除失败，磁盘保持原样:`, error);
      }
    }

    throw error;
  }
}

/* ------------------------------------------------------------------ *
 * 异步读写（大块存档载荷，不进缓存）
 * ------------------------------------------------------------------ */

export async function readLargeAsync<T = unknown>(key: string): Promise<T | null> {
  if (storageMode !== 'indexeddb') {
    const raw = safeLocalGet(key);
    if (raw === null) {
      return null;
    }

    try {
      return JSON.parse(raw) as T;
    } catch (error) {
      console.warn(`[Storage] ${key} 不是合法 JSON，已忽略:`, error);
      return null;
    }
  }

  try {
    return await idbGet<T>(key);
  } catch (error) {
    console.warn(`[Storage] 读取 ${key} 失败:`, error);
    return null;
  }
}

export async function writeLargeAsync(key: string, value: unknown): Promise<void> {
  if (storageMode !== 'indexeddb') {
    if (!safeLocalSet(key, JSON.stringify(value))) {
      throw new StorageQuotaError(`写入 ${key} 失败：本地存储空间已满`);
    }
    return;
  }

  await idbSet(key, value);
}

export async function removeLargeAsync(key: string): Promise<void> {
  safeLocalRemove(key);

  if (storageMode !== 'indexeddb') {
    return;
  }

  await idbDelete(key);
}

/** 列出某个前缀下的所有 key（IndexedDB 与降级路径行为一致）。 */
export async function listKeysByPrefixAsync(prefix: string): Promise<string[]> {
  if (storageMode !== 'indexeddb') {
    const legacyPrefixes = MIGRATED_KEY_PREFIXES.filter(item => item.startsWith(prefix) || prefix.startsWith(item));
    const collected = new Set<string>();

    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key && (key.startsWith(prefix) || legacyPrefixes.some(item => key.startsWith(item)))) {
          collected.add(key);
        }
      }
    } catch {
      // localStorage 不可用，返回空
    }

    return [...collected];
  }

  const keys = await idbKeys();
  return keys.filter(key => key.startsWith(prefix));
}

/* ------------------------------------------------------------------ *
 * 重置（测试与排障）
 * ------------------------------------------------------------------ */

/**
 * 测试与排障用：重置模块状态，让下次 initialize 重新走一遍迁移。
 *
 * 🔴 **只重置内存里的连接与缓存，不动任何持久化数据。**
 * 这里刻意不提供「清空存储」的接口 —— 存储层管着存档载荷，
 * 而存档只能由用户在设置面板里手动删。将来要接重置流程，
 * 也请走 `clearLocalGameState()`（只清会话 + 消息 + 统计变量，保留存档）。
 */
export function resetStandaloneStorageForTesting(): void {
  memoryCache.clear();
  storageMode = 'uninitialized';
  lastMigrationReport = { mode: 'uninitialized', migratedKeys: [], failedKeys: [], clearedLocalCopies: false };
  closeStandaloneDatabase();
}

/** 排障用：把存储层的当前状况暴露到 window，供 E2E 与人工检查。 */
export function installStandaloneStorageBridge(): void {
  if (typeof window === 'undefined') {
    return;
  }

  (window as unknown as Record<string, unknown>).__MYRAIDREALM_STORAGE__ = {
    initialize: initializeStandaloneStorage,
    report: getStandaloneStorageMigrationReport,
    mode: getStandaloneStorageMode,
    readSync: readStorageSync,
    readLarge: readLargeAsync,
    listKeys: listKeysByPrefixAsync,
    reset: resetStandaloneStorageForTesting,
  };
}
