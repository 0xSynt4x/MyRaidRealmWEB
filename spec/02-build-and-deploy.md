# 02 · 构建、产物与部署

## 命令与顺序

| 命令                | 行为                                             |
| ------------------- | ------------------------------------------------ |
| `pnpm build`        | 主构建（production）→ **然后**构建预设包         |
| `pnpm build:dev`    | development 模式主构建 → 然后 development 预设包 |
| `pnpm watch`        | development + `--watch`，只监听主构建            |
| `pnpm build:preset` | 只构建预设包                                     |

**顺序不能反。** 主构建的 `output.clean: true` 会把整个 `dist/` 清空，
所以预设包构建必须排在主构建**之后**——`package.json` 的 `build` 脚本用 `&&` 串起来正是为此。
单独跑 `pnpm build:preset` 而不重新跑主构建是可以的（它不动主产物）。

## 产物结构

```text
dist/
├─ index.html              主产物：JS / CSS 已内联
├─ index.js.LICENSE.txt
├─ 404.html                ┐
├─ favicon.ico             ├ 来自 src/static/，原样拷到根
├─ apple-touch-icon.png    ┘
├─ assets/                 图片 / 音频（同级相对资源）
│  ├─ audio/  banner/  home/  ornaments/ …
└─ preset-package/
   └─ index.js             预设包（见 07-presets.md）
```

**「单文件」的准确含义**：`index.html` 里 JS 与 CSS 全部内联，没有外部脚本 / 样式请求。
但**图片与音频不是内联的**——它们以同级相对路径放在 `dist/assets/`。
所以分发时要把整个 `dist/` 一起带走，只拿 `index.html` 会缺图。

正式构建关闭 source map，不生成或部署 `.map` 调试文件；开发构建保留 `eval-source-map` 供本地调试。发布检查会拒绝混入任何 `.map` 文件的正式产物。
整目录表示新部署仍包含所有运行资源；Wrangler 按内容指纹复用服务器已有文件，只上传缺失内容。未变化的音乐、图片和预设不重复上传，不使用 `--skip-caching`。

## 内联是怎么做到的

| 目标         | 机制                                                                               |
| ------------ | ---------------------------------------------------------------------------------- |
| JS 内联      | `HtmlInlineScriptWebpackPlugin`                                                    |
| CSS 内联     | `MiniCssExtractPlugin` 抽取 → `HTMLInlineCSSWebpackPlugin` 注入 `<style>`          |
| 强制单 chunk | `LimitChunkCountPlugin({ maxChunks: 1 })`                                          |
| 零外部依赖   | 构建配置**不设 `externals`**，所有依赖一律打包进产物                               |
| 压缩         | production 用 `TerserPlugin`，`mangle.reserved: ['_', 'toastr', 'YAML', '$', 'z']` |

🔴 **`mangle.reserved` 里的名字不能删。** 这些是挂在 `globalThis` 上被裸调用的全局
（如 `_`、`toastr`），压缩器改了名就会在运行时找不到。

🔴 **不要为了省体积重新引入 `externals` 或 CDN 依赖。** 历史上 vue / pinia / klona / lodash
都走过 CDN，结果 CDN 一断就白屏且没有任何提示。现在的取舍是：产物必须能断网启动。

## 静态资源

### `src/static/` —— 原样拷到产物根

`CopyStaticToRootPlugin` 把该目录下的**文件**直接 emit 到产物根目录，不参与打包、不加内容哈希。
目前三个文件：`favicon.ico`、`apple-touch-icon.png`、`404.html`。

🔴 **`404.html` 必须保留在站点根目录。** Cloudflare Pages 只在站点根找 404 页，
而且「根目录存在 404 页」这件事本身就是关掉它「任何找不到的网址都回首页」这个默认行为的开关。
一旦丢失，任何不存在的 URL 都会返回整份首页（约 2.9 MB）。

🔴 这些文件**不能走 webpack 资源处理**：那会被带上内容哈希塞进 `assets/`，路径就全错了
（浏览器找的是写死的 `/favicon.ico`）。

### `src/assets/` —— 走打包，落到 `dist/assets/`

| 导入写法                       | 结果                                                              |
| ------------------------------ | ----------------------------------------------------------------- |
| `import x from './a.webp?url'` | 落到 `dist/assets/<源目录>/<name>.[contenthash:8].webp`，返回 URL |
| `import s from './a.txt?raw'`  | 返回**文件源码字符串**，不进产物目录                              |
| `import s from './a.css?raw'`  | 同上，CSS 以字符串形式拿到                                        |

目录名沿用 `src/assets/` 下的原名（`banner` / `home` / `ornaments` / `audio`…），
这样打开产物目录一眼能看出文件属于哪类素材。文件名带 8 位内容哈希，换素材后 URL 跟着变，不吃旧缓存。

### HTML 模板

`src/index.html` 是**纯外壳**（meta / title / 图标声明 / 空的 `#app`），不含任何素材。
模板里写 `<link href="/x">` 会被 `html-loader` 当成模块解析然后构建失败，
所以规则里已设 `sources: false`。**不要改回默认值**——除非同时确认模板里真的没有需要解析的属性。

## 部署

- 主产物 `dist/` 部署到 **Cloudflare Pages**，自定义域名 `myraidrealms.cc.cd`。
- 预设包随 `dist/` 一起部署，走同域路径（详见 `07-presets.md`）。
- Pages Functions 放在项目根 `functions/`，也会随部署一同发布；发布差异判断须覆盖整个 `dist/` 与 `functions/`，不能只比较 `dist/index.html`。
- `package.json` 的 `version` 是唯一应用版本源，构建注入首页；开发者发布日志按 SemVer 记录，玩家日志改动必须在最终 build 前完成。
- 🔴 **分发只有「整目录部署到线上」这一条路**，没有「下载单个 HTML 到本地玩」的通道。
  `dist/index.html` 引用了同级 `assets/`（30 个文件）与 `preset-package/`，脱离它们打不开完整游戏。

### Pages Functions（同域跨域中转）

项目根的 `functions/` 目录随 Pages 项目一起部署，提供 `functions/api/relay.ts` —— 一个同域跨域中转端点。

- 用途：部分第三方 AI 接口不返回跨域响应头，网页版直连会被浏览器拦成 `Failed to fetch`。
  前端在**直连一个字都没收到**时，改打 `自己域名/api/relay?target=<上游完整地址>` 重试一次
  （开关「接口跨域自动中转」，默认开，存在 localStorage 键 `apiCorsRelay`）。
  判据与地址构造在 `runtime/corsRelay.ts`，接线点在 `runtime/standaloneProviderCore.ts` 与
  `src/utils/openAiCompatibleModels.ts`（拉模型列表那条路）。
- 🔴 **`functions/` 必须在项目根，不能放进 `dist/`。** `wrangler pages deploy dist` 只吃一个目录参数，
  Functions 目录是按**当前工作目录**（不是 `dist`）解析的，官方文档也明确「不要放进静态根」。
- 🔴 **`functions/` 不在 `tsconfig.json` 的 include 里**，`pnpm typecheck` 查不到它；
  `pnpm lint` 会查（见 `eslint.config.mjs` 里 `functions/**` 那段）。改它之后要单独留意。
- 🔴 **Docker + nginx 这条通道没有中转。** 镜像里只有 `dist/` 静态产物，不带 `functions/`，
  `nginx.conf` 也没有对应的反向代理。走容器部署时，无 CORS 的第三方接口在网页端依然连不上，
  开关打开也不会生效（请求会直连失败并原样报错）。
- 免费版 Pages Functions 额度是 **10 万请求/天**。只有真正走中转的请求才计入
  （`_routes.json` 由 wrangler 按实际 Function 路径自动生成，静态素材不进 Function），
  正常使用远低于额度。

## 容器化运行与 e2e 验证

除 Cloudflare Pages 外，仓内还带一套容器化方案，用于**本地起完整环境并跑端到端测试**。
依赖解析、构建、运行全部在容器内完成 —— **宿主只需要 docker，不需要装 node 或 pnpm**
（本仓 pin 的是 `pnpm@11.5.2`，宿主环境不一定装得上）。

| 文件                 | 作用                                                              |
| -------------------- | ----------------------------------------------------------------- |
| `Dockerfile`         | 多阶段构建：`node:22-alpine` 构建 → `nginx:alpine` 运行           |
| `docker-compose.yml` | 一条命令起环境，对外 **8080**                                     |
| `nginx.conf`         | 静态托管；`index.html` 不缓存，带哈希的资源长缓存；开 gzip        |
| `.dockerignore`      | 挡掉 `node_modules` / `dist` / `.git` / `e2e`，避免构建上下文爆炸 |
| `e2e/`               | Playwright 用例与配置（见下）                                     |

```bash
docker compose up --build     # 构建并启动 → http://localhost:8080
docker compose logs -f        # 看日志
docker compose down           # 停掉（镜像保留，下次 up 秒起）
```

构建阶段用的是 `pnpm build`，所以「预设包必须排在后」这条顺序约束（见开头）自动生效。
运行镜像里**只有 `dist/` 产物**，源码、依赖、构建工具都不进去。

🔴 **改了源码必须重新 build 镜像**，`docker compose restart` 不会带上新代码。

### e2e

`e2e/` 用 Playwright 测**容器里的部署产物**，不是开发服务器。默认打 `http://127.0.0.1:8080`，
可用 `PLAYWRIGHT_BASE_URL` 覆盖。浏览器直接用官方 Playwright 镜像自带的，不需要额外下载。

```bash
docker run --rm --network host --ipc=host \
  -v "$PWD/e2e:/e2e" -w /e2e \
  mcr.microsoft.com/playwright:v1.63.0-noble npx playwright test
```

覆盖两组用例：**部署冒烟**（渲染、无运行时错误、静态资源可达、缓存策略、本地存储可用）
与**存储迁移**（老数据搬进 IndexedDB 且清掉旧副本、迁移后刷新仍读得到、6MB 载荷读写完整）。

🔴 **`pnpm build` 不做类型检查** —— webpack 的 `ts-loader` 开着 `transpileOnly: true`。
构建通过**不等于**类型正确，类型问题要靠单独跑 `pnpm typecheck`（`vue-tsc --noEmit`）发现。

### 环境注意

若宿主家目录不可写，`docker compose build` 会因为写不了 `~/.docker/buildx/` 而失败。
把 buildx 状态目录指到仓内即可：

```bash
BUILDX_CONFIG="$PWD/.docker-buildx" docker compose build
```

（`.docker-buildx/` 已在 `.gitignore` 中。）

## 构建相关硬约束

1. 产物必须能**断网启动**，零外部 CDN 依赖。唯一允许的外链是 `src/global.css` 里的字体 `@import`。
2. 不要动 `output.clean` 与「预设包排后」的顺序。
3. 不要把 `src/static/` 的文件挪进 `src/assets/`。
4. 新增静态文件放 `src/static/` 时，确认它确实需要待在**根路径**且**不带哈希**。
