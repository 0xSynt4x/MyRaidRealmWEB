# 10 · CI、验收与发布

## 提交前必过

```bash
pnpm typecheck    # vue-tsc --noEmit，应为 0 错误
pnpm test         # 两组测试都必须看到完整结束汇总
pnpm lint         # ESLint 9 flat config，应为 0 error（warning 是已知技术债）
pnpm build        # 构建必须成功
pnpm check:i18n   # 改动语言文件时必跑
```

本地提交检查顺序为 `typecheck → test → lint → build`；下方 CI 的实际顺序单独列出。
版本、发布说明和玩家日志必须先完成再跑最终构建，已通过且输入未变的检查不重复执行。
格式检查只针对本次改动文件，不跑全仓格式化来处理无关历史问题。

## CI 流程

`.github/workflows/ci.yml`，push / PR 到 `main` 触发，步骤顺序：

```text
Checkout → Setup pnpm → Setup Node(.nvmrc) → Install
  → Typecheck → Lint → Test → Build
```

- Test 放在 Build **之前**：测试不过就别浪费构建时间。
- 🔴 **CI 不跑 Prettier。** 仓库里有存量格式失败（未整体格式化），
  所以「CI 绿」不代表格式没问题，也**不要**用「CI 会格式化」当理由。
- 同一分支的重复推送只保留最新一次运行（`concurrency.cancel-in-progress`）。
- 🔴 **CI 不产出可下载的构建产物。** 以前有一步 `actions/upload-artifact` 上传
  `dist/index.html`，已随「只走线上分发」的定位一起删除——构建只用于验证，产物由部署流程产出。

## 部署流程

分发只有「整目录部署到线上」一条路，**没有** tag / GitHub Release 通道
（历史上的 `.github/workflows/release.yml` 已删除）。

1. 核对当前项目根、分支、远程仓库和本次改动范围，避免进入模板下的同名目录。
2. 先判断有无待上线的应用、资源、预设、构建配置或 Pages Functions 变化。纯文档改动、仅提交或推送不升应用版本，不自动部署；修改发布流程也不等于授权部署应用。
3. 真正上线时先更新 `package.json` 的 SemVer 版本，整理唯一的对应版本发布说明；玩家可感知的变化同步更新 `src/utils/changelog.ts`。不再按 Git 提交数记日志，也不回填历史编号。
4. 顺序完成本地四项检查与最终生产构建。标准 `build` 已包含主构建、预设包和发布元数据 / 产物检查；构建后再改输入，必须重新验证受影响部分并重建。
5. 记录完整 `dist/` 与根目录 `functions/` 的文件清单、字节数、SHA256，与最近一次已验收清单比较，列出新增、变化、删除及复用文件，显示变化文件的大小。正式产物不得包含 `.map` 调试文件。仅与可信的已验收线上基线一致时才能跳过部署；配置和 Functions 变化也须纳入判断。
6. 按授权仅提交本次文件，推送后逐字核对本地与远程完整 SHA。从正确项目根使用 `wrangler pages deploy dist --project-name=myraidrealms --branch=main` 发布，使根目录 `functions/` 同步参与打包。保留完整运行资源清单，由 Wrangler 自动跳过服务器已有内容；不使用 `--skip-caching`，不通过移走未变化的音乐或图片实现增量。不要用脏工作区参数掩盖发布来源。
7. 先验本次部署专属地址，再验自定义域名。默认只下载首页、新增及变化文件，按最终状态码、字节数和 SHA256 核对；路径、字节数及 SHA256 均与已验收清单一致的文件复用历史验收记录，不重复下载。每次仍检查自定义 404、中转接口和本次删除文件；路由或 Functions 改动时补验受影响路径。没有可信基线时才全量核对。两端通过后保存完整清单、增量报告及所继承的基线，分开记录本次实测与历史复用数量。

本地 `tools/release-artifacts.cjs` 提供 `snapshot <清单>`、`compare <新清单> <上次已验收清单> <差异报告>`、`verify <清单> <网址> <报告> [待验文件路径…]`。增量核对向 `verify` 传入差异报告的 `verificationPaths`；不传路径才会全量下载。默认使用 Node + curl，最多并行 4 个下载。

- 常规提交、推送和发布不重建代码图谱、不检查图谱新鲜度，也不为发布停止图谱服务；只在用户单独要求维护图谱时执行。
- 使用当前有效的 OAuth 登录结果，不从凭据文件提取 token，不靠 mtime 判断登录；代理按本次连通性探测选择，不照抄历史端口。
- `/404.html` 可能重定向至 `/404`，跟随后应与本地自定义 404 页一致；未知路径须返回 404，中转端点 `/api/relay` 不带 target 须返回 400。不要向真实上游发送测试密钥。
- Functions 源码指纹、部署结果和端点探针共同保留；一个端点响应不能证明所有后端逻辑正确。
- 专属地址通过而自定义域名失败时，先针对失败请求排查缓存或网络；保存原报告与补测记录，不盲目重复部署或全量下载。
- 默认不启动浏览器、截图或自动游玩。HTTP 核对证明发布文件一致，交互、视觉及玩法由单独授权测试或用户手测覆盖。
- 报告本地检查、本次增量验收、历史基线复用和远程 CI 的实际状态；历史复用不能表述成本次重新全量实测。未等待或读取远程 CI 时不得声称 CI 通过。

构建与 Functions 细节见 `02-build-and-deploy.md`；版本规则见 `CONTRIBUTING.md` 和 `memory/verify-and-release.md`。

## 测试

```bash
pnpm test   # 本地内容测试完成后，继续执行 AI 调试失败检查
```

🔴 **「CI 绿」≠「测试全过」。** 这个跑器出现过**假绿**：
没有看门狗时 node 会静默退出 0，看起来通过实际什么都没跑。

判据要看**日志里的 `✔` 条数、`✖` 条数与结束汇总行**，不要只看退出码。

🔴 **还要盯「总数」。** 用例里抛未捕获异常会让进程**中途退出**，排在后面的用例根本不会跑 ——
表现是「`✔` 条数比平时少一大截」而不是「`✖` 变多」，只看失败数会低估问题。
总数会随用例变化，应与当前跑器注册项及对应基线核对，不把历史的 94 条等固定数字当作长期判据。
必须同时看到本地内容测试和 AI 调试失败检查两组结束汇总；不要为了核对总数切换或覆盖当前工作区。

### 测试环境的替身清单

测试跑在 Node 里，没有浏览器。跑器用 `Object.defineProperty(globalThis, ...)` 垫了这些：

| 全局名                  | 替身          | 说明                                                                                                                      |
| ----------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `localStorage`          | 内存 Map 版   | 挂在 `globalThis` 上                                                                                                      |
| `window`                | **部分替身**  | 只有 `document` / `parent` / `location` / `dispatchEvent` / `setTimeout` / `clearTimeout` / `frameElement` / `innerWidth` |
| `document`              | 极简替身      | `documentElement.lang` / `body.appendChild` / `createElement` / `querySelector`                                           |
| `File`                  | 继承 `Blob`   | 带 `name` / `lastModified`                                                                                                |
| `toastr`                | 空实现        | 四个方法都是空函数                                                                                                        |
| `eventOn` / `eventEmit` | mock 事件总线 | 存在 `Map` 里，没有真实事件循环                                                                                           |

`fetch` 由各用例按需替换，测完在 `finally` 里还原。

🔴 **`window` 是部分替身，它上面没有 `localStorage`。**
代码里写 `window.localStorage`，浏览器里等价于 `localStorage`，测试里却是 `undefined` ——
再被 `try/catch` 一吞就变成**静默读空**：不报错、不打日志，极难定位。

**铁律：拿这些 mock 的东西一律写裸全局名（`localStorage`）或 `globalThis.xxx`，不要写 `window.xxx`。**

### 测试环境的三条铁律

1. **假请求必须响应取消。** 否则被测代码的取消分支永远走不到。
2. **假流式要把 `[DONE]` 吊在闸门后。** 提前放行会让流式解析测不出真实时序。
3. **界面流式投影有 120ms 防抖**，只 flush 微任务等不到结果——测试里要推进假时钟。

## 静态检查的两个盲区

- 🔴 **`eslint.config.mjs` 的 `ignores` 必须显式列 `Temp/**`。**
  ESLint 不读 `.gitignore`，漏了本地 lint 会被几百条临时脚本噪音淹没，
  掩盖源码里的真实错误。
- 🔴 **测试文件不在 `tsconfig.json` 的 `include` 里**（只含 `src` / `runtime` / `schema` / `*.d.ts`），
  所以 `vue-tsc` **查不出**测试文件里的错误 —— 不只「重复函数实现」，
  **接口误用也一并漏掉**：公开函数从同步改成异步后，调用方漏了 `await`、拿 Promise 当对象用，
  类型上本该直接报错，却查不出来，一直拖到运行时才炸。
  所以**改公开函数签名时必须手动全局搜调用点**，改测试文件时要靠运行、不能只靠类型检查。

## 产物验收

构建完成后确认：

1. 构建依赖自包含，无外部 CDN 运行时依赖，唯一允许的既有外链是字体 `@import`；实际离线启动属于单独功能测试，不因文件核对通过而宣称已实测。
2. `dist/` 根目录有 `404.html`、`favicon.ico`、`apple-touch-icon.png`。
3. `dist/preset-package/index.js` 存在（预设包构建没被主构建清掉）。
4. 完整清单涵盖运行页面、预设、图标、素材、许可文件及 Functions，不含 source map；对应版本与玩家日志已通过 `check:release -- --artifact`。
5. 两个线上地址的本次新增及变化文件均匹配；未变化文件有可信的继承记录，未知路径、中转端点及删除文件行为符合上方约定。

单独执行浏览器或人工功能测试时，再核对预设实际加载和 `_`、`toastr` 等全局垫片；未执行时在报告中说明。
