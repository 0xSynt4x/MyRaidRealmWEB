# 贡献指南 / Contributing

感谢你对 **1980s-NW (MyRaidRealm)** 的关注。本文件说明本地开发与提交约定。

## 环境要求

- Node.js（见 `.nvmrc`，当前为 24；最低 18）
- pnpm 9+（推荐使用 `packageManager` 字段固定的版本）

## 本地开发

```bash
pnpm install        # 安装依赖
pnpm build          # 生产构建 -> dist/index.html
pnpm watch          # 开发模式，监听重建
```

## 提交前自检

在提交 PR 前，请确保以下命令依次通过（CI 包含同样四项，实际顺序见 `.github/workflows/ci.yml`）：

```bash
pnpm typecheck      # 类型检查，应为 0 错误
pnpm test           # 测试脚本
pnpm lint           # ESLint，应为 0 error（warning 为已知技术债）
pnpm build          # 构建应成功
```

改动语言文件时还要跑：

```bash
pnpm check:i18n     # 词条体检：中英 key 对应、英文残留中文、占位符一致
```

可选：

```bash
pnpm format         # 用 Prettier 格式化（注意：存量代码尚未整体格式化，
                    # 请只对你改动的文件运行，避免产生巨大 diff）
pnpm lint:fix       # 自动修复可修复的 lint 问题
```

> ⚠️ **CI 不跑 Prettier**，所以「CI 绿」不代表格式没问题。
> ⚠️ **「CI 绿」也不等于「测试全过」**：测试跑器出现过假绿（无看门狗时 node 静默退出 0），
> 判据要看日志里的通过条数与结束汇总行，不要只看退出码。

## 代码风格

- 语言：TypeScript + Vue 3 `<script setup>` SFC。
- 缩进 2 空格，单引号，行尾 LF（由 `.gitattributes` 与 Prettier 保证）。
- 目录约定见 `README.md` 的「目录结构」一节。
- 各子系统的工程细则见 [`spec/README.md`](./spec/README.md)（索引 → `spec/NN-*.md`），
  改对应模块前先扫一眼那篇，能省掉不少试错。
- AI 编码代理的工作准则见 [`AGENTS.md`](./AGENTS.md)。
- 独立版边界：所有能力都在本仓的网页源码、运行时与 standalone 资产里实现，
  不引入任何外部运行时或脚本依赖。

## 🔴 高敏感资产：改动前必须先确认

仓库里有几处是**逐字手工设计**的，不接受未经确认的直接改动：

| 路径                                   | 是什么                        | 为什么敏感                       |
| -------------------------------------- | ----------------------------- | -------------------------------- |
| `schema/`                              | 存档数据结构契约              | 改动会波及存档兼容与变量更新链路 |
| `src/assets/standalone-local-content/` | 本地提示词文本（含 EJS 模板） | 会被**原样**拼进发给模型的提示词 |
| `src/assets/standalone-worldbooks/`    | 内置世界资料                  | 同上，逐字写进提示词             |
| 各预设里的提示词文本                   | 开局提示词                    | 同上                             |

这几处的内容是维护者逐字打磨出来的，**每一个字都有意义** —— 改一个标点、调一处措辞、
加一行 EJS 控制、挪一个换行，全都算改动。

- 想改请**先开 Issue 说明「改哪一句 / 改成什么 / 为什么」**，确认后再提 PR。
- 「顺带调整」「统一措辞」这类理由**不构成授权**。
- 未经确认直接改这几处的 PR 会被要求先回退。

## 提交信息

建议采用 [Conventional Commits](https://www.conventionalcommits.org/) 风格，例如：

- `feat: 新增 XXX 预设`
- `fix: 修复变量更新在 XXX 情况下丢失`
- `docs: 更新 README`
- `chore: 升级依赖`

## Changelog 约定

`CHANGELOG.md` 按**发布版本**记录变更，遵循 Keep a Changelog；应用版本遵循 SemVer，不按 Git 提交逐条记账。

- 开发中的重要变更写在 `## [Unreleased]` 下，按 `Added` / `Changed` / `Fixed` / `Removed` 分类；多个提交合并成一份发布说明。
- 真正上线时才更新 `package.json` 的 `version`，并将未发布内容归入 `## [x.y.z] - YYYY-MM-DD`（新版本在前）；同一版本只保留一节。
- 不兼容变更升主版本；兼容的新功能升次版本；兼容的修复升补丁版本。纯文档、仅提交或推送不升发布版本。
- 内容写重要变化、影响和必要证据，不照抄 Git 提交标题，不写 Git 编号，不为回填编号单开提交。
- 玩家可见变化同时更新 `src/utils/changelog.ts`。应用版本由构建从 `package.json` 注入，不能按日期组数推算；同日再次发布也要升版本。
- **版本和两份日志必须先写好，再跑最终构建。** 构建后再改版本或玩家日志，必须重新构建；不能把旧 `dist/` 当作本次产物。
- 既有日期时间线保留为历史记录，不再要求日志条数等于 Git 提交数。

发布前核对 `package.json` 的版本与本次发布标题一致、只有一条对应版本说明；检查格式：

```bash
node -p "require('./package.json').version"
pnpm check:release
pnpm exec prettier --check CHANGELOG.md package.json
```

## 部署流程

分发只有「整目录部署到线上」一条路，没有 tag / GitHub Release 自动发布通道。

1. 确认存在待上线的应用、资源或 Pages Functions 变化；纯文档变更不升版本、不重复部署。
2. 整理版本与更新日志，执行 `typecheck → test → lint → build`；构建后检查版本、新日志和完整产物。
3. 部署前记录完整 `dist/` 文件清单与内容指纹，并检查 `functions/`。不能只凭 `index.html` 判断有无变化；没有已验收的线上基线时不能断言无需部署。
4. 把 `dist/` **整个目录**连同项目根的 Pages Functions 部署到 Cloudflare Pages（自定义域名 `myraidrealms.cc.cd`）。正式产物不含 `.map` 调试文件；Wrangler 复用服务器已有内容，只上传缺失文件，不使用 `--skip-caching`。
5. 专属地址及自定义域名默认增量验收：首页、新增及变化文件实测，未变化文件按完整内容指纹继承已验收记录；每次检查自定义 404、中转接口及删除文件。没有可信基线才全量下载，并分别记录本次实测与历史复用数量。

> ⚠️ 只拿 `dist/index.html` 分发会缺图、也加载不到开局预设——它引用了同级
> `assets/` 与 `preset-package/`。玩家一律通过线上网址访问，**不支持**下载 HTML 到本地玩。

## 已知技术债

完整清单见 [`spec/11-known-issues.md`](./spec/11-known-issues.md)，这里只列最常撞到的三条：

- `src/App.vue` 的向导显示判断在 `computed` 内写入状态（`vue/no-side-effects-in-computed-properties`
  已降级为 warning），后续应重构为 `watch` / 显式方法。属真实反模式，但重构涉及核心开局逻辑，
  请单独跟进，不要顺手改。
- 测试脚本 `scripts/tests/` 历史上依赖 monorepo 根环境（需要 `lodash`、`yaml` 等运行时依赖）。
  当前 CI 已在执行 `pnpm test`，改测试相关代码前先本地实跑一遍确认，别按这条旧记录下判断。
- 仓库存量代码**未整体跑过 Prettier**，全仓库范围跑 `format:check` 会大量失败。
  判断风格以 `.prettierrc.json` 为准，**只对改动的文件**跑 `format`。
