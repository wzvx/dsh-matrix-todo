# dsh-matrix-todo 开发交接

> 给下一个开发 session 的「项目记忆」。发版或收工时更新；新 session 开场先读这份文档，
> 再读 `CHANGELOG.md` 与 `git log --oneline -10`。最后更新：2026-12-29（1.2.0 已发布）。

## 1. 当前状态

| 项目 | 值 |
| --- | --- |
| 仓库路径 | `C:\Users\Administrator\Documents\dsh-matrix-todo\dsh-matrix-todo` |
| 远端 | https://github.com/wzvx/dsh-matrix-todo（`origin`，分支 `main`） |
| git HEAD | 发布提交 `3d902ed` Release 1.2.0: sidebar due-date reminder；tag `v1.2.0` 指此提交，其后只有 docs 状态更新提交，HEAD 会领先若干提交（以 `git log` 为准） |
| tag | `v1.0.0`、`v1.0.1`、`v1.1.0`、`v1.1.1`、`v1.1.2`、`v1.1.3`、`v1.2.0`（`v1.2.0` == `3d902ed`，已推送 origin） |
| npm | `dsh-matrix-todo@1.2.0`（latest），shasum `37a30d1d5e49c305814460dfd98231c489b84a9d`，unpackedSize `150954`，11 文件；registry shasum 与本地 `npm pack --dry-run` 一致（发布后约 4 分钟可见） |
| GitHub Release | https://github.com/wzvx/dsh-matrix-todo/releases/tag/v1.2.0（Latest；`v1.1.3` 只有 tag/npm，没有 GitHub Release） |
| 本地安装 | profile `desktop` 的 `package.json:16` 用 `link:` 指向本目录；bundle patch row `id: matrix-todo` |
| 数据文件 | `%DSH_PROFILE_DIR%/data/dsh-matrix-todo/todos.json`（本机现 5 条、`seeded: true`、默认设置） |
| 校验基线 | 1.2.0 工作区复跑全绿：三个 JS 文件语法检查通过；EN/ZH 字典各 87 键；CSS 花括号配平 0；store 冒烟 9 项通过（order `CBDA`、reload 5、`seeded true`、`frame grid`、fresh `seeded false`）；`npm test` 10/10 通过（`test/sidebar-due.test.mjs`）；`npm pack --dry-run` = 11 文件 / 42.2 kB / unpacked 151.0 kB |
| 门禁 | 发布前（发布提交 `3d902ed` + tag `v1.2.0`，尚未上 registry）复跑 `_gate_run.mjs`：`safeToPublish=true`，0 error / 2 warn（`client-double-load`、`tool-none-registered`，均为已知误报）/ 1 info（`unscoped-name`），unpackedSize 150954；`no-tests`、`git-uncommitted`、`git-tag-missing` 均消除。发布后复跑会变成 1 error / 3 warn：`version-taken`（1.2.0 已在 registry，预期）+ `git-tag-elsewhere`（docs 提交在 tag 之后，预期），不是回归；下次发版前先 bump 版本 |
| 市场条目 | 已上架：PR #14253 合并；分类修正 PR **#14477 已合并**（`category: tools`，网站显示 **Tools & Capabilities**）。账号改名后条目迁到 `wzvx__dsh-matrix-todo.yml`，重命名 PR **#16540 已合并**（2026-11-18），条目现为 `data/plugins/wzvx__dsh-matrix-todo.yml`；条目**没有 version 字段**，所以发新 npm 版本不需要开市场 PR |

## 2. 架构地图

| 文件 | 职责 |
| --- | --- |
| `index.js`（123 行） | Host 半。`export const inject = ['webServer']`；`PREFIX = '/matrix-todo/api/'`；`ACTIONS` = list/seed/create/update/toggle/remove/clearCompleted/reorder + 特判 `saveSettings`；`resultOf()` 统一返回 `{ todos, settings, seeded }`；同源护栏 `refusalOf()`（优先 `ctx.get('connection').requestRejection`，否则 loopback + host + `sec-fetch-site`/`origin` 校验）→ 非 GUI 请求 403；`apply()` 里 `store.load()` 后注册 prefix 路由，`ctx.effect` 清理时 `store.close()` |
| `lib/store.js`（511 行） | 唯一状态源。`createStore({ file })`：内存 `{ todos, settings, reordered, seeded, corrupt, sealed }` + 串行写队列；原子写（tmp + rename）；坏文件备份为 `todos.corrupt-<ts>.json`；`DEFAULT_SETTINGS` 与 `VERSION = 1`、`MAX_TODOS = 500`；`resolveDataFile()` 默认 `$DSH_PROFILE_DIR/data/dsh-matrix-todo/todos.json`；所有入参在写内存前 sanitize（title 1–200、dueDate `YYYY-MM-DD`、ratio 0.2–0.8 三位小数） |
| `client.js`（2284 行 / 104614 B） | Client 半，单文件。模块工厂内常量：`NS='matrixTodo'`、`PANEL_ID='matrix-todo'`、`API_PREFIX='matrix-todo/api/'`、`ORDER=21`、`AUTHOR_URL/REPO_URL/ISSUES_URL`、`DEFAULT_SETTINGS`（需与 store 同步）、`EN`/`ZH` 字典（各 87 键）、`CSS` 数组、侧栏提醒的 `DUE_TONE_ATTR`/`SIDEBAR_STYLE_ATTR`/`SIDEBAR_CSS` 与工厂级共享 store（`sharedTodos`/`sharedRevision`/`dueSnapshot`，`summarizeDue`/`adoptTodos`/`refreshDueFrom*`）。组件：`DatePickerPanel`(428)、`PanelIcon`(561)、`SidebarDueMarker`(679)、`SettingsPanel`(832)、`TodoRow`(1022)、`QuadrantCard`(1242)、`CompletedList`(1473)、`TodoPage`(1526)。挂载：`ctx.locale.register(NS,{en,zh})`、`sidebar.panellist`（label 为 thunk）、`sidebar.panellist.trailing`（不可见 `SidebarDueMarker`）、`main`（key=matrix-todo，inject `t/localeSource/setNavLabel`）；`ctx.effect` 向 `document.head` 注入/移除 `style[data-matrix-todo-sidebar]` |
| `locale/en.json`、`locale/zh.json` | **只含 `meta.title` / `meta.description`**（侧栏与插件页展示用）。真正的 UI 文案在 `client.js` 的 `EN`/`ZH` 里，两处不要混淆 |
| `cordis.patch.yml` | `insert: [{ id: matrix-todo, name: dsh-matrix-todo }]` |
| `package.json` | 包名/版本/元数据；`dsh.bundle.patch` 与 `dsh.client`（platform=web, immediately, inject locale+sidebar）决定安装行为 |

数据落点：单文件 JSON，结构 `{ version, todos[], settings{}, reordered, seeded }`；数组顺序即象限内显示顺序。

## 3. 常用命令

```bash
cd "/c/Users/Administrator/Documents/dsh-matrix-todo/dsh-matrix-todo"

# 语法 + JSON + 字典键数 + CSS 花括号
node --input-type=module --check < client.js && node --check index.js && node --check lib/store.js
node -e "for (const f of ['package.json','locale/en.json','locale/zh.json']) JSON.parse(require('fs').readFileSync(f,'utf8')); console.log('json ok')"
node -e "const s=require('fs').readFileSync('client.js','utf8');const c=(a,b)=>(s.slice(s.indexOf(a),s.indexOf(b)).match(/^ {6}'[^']+':/gm)||[]).length;console.log('EN',c('const EN =','const ZH ='),'ZH',c('const ZH =','const CSS ='))"
node -e "const s=require('fs').readFileSync('client.js','utf8');const a=s.indexOf('const CSS = ['),b=s.indexOf('].join',a);let d=0;for(const ch of s.slice(a,b)){if(ch==='{')d++;else if(ch==='}')d--}console.log('css balance',d)"

# 离线回归测试（10 项；node --test 自动发现 test/）
npm test
```

store 冒烟（临时目录，不碰真数据）：

```bash
node --input-type=module -e "
import {createStore} from './lib/store.js';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'mtd-')), file=join(dir,'todos.json');
const s=createStore({file}); await s.load();
const A=(await s.create({title:'A',important:true,urgent:true}))[0].id;
const B=(await s.create({title:'B',important:true,urgent:false}))[0].id;
await s.create({title:'C',dueDate:'2026-01-02'});
const D=(await s.create({title:'D'}))[0].id;
await s.reorder({id:D,beforeId:A});
console.log('order',s.list().map(t=>t.title).join(''));            // CBDA
await s.update({id:B,title:'B2'}); await s.toggle({id:B});
await s.saveSettings({frame:'grid',fontSize:15});
console.log('seed on non-empty added',(await s.seed({items:[{title:'x'}]})).added);
const s2=createStore({file}); await s2.load();
console.log('reload',s2.list().length,'seeded',s2.seeded(),'frame',s2.settings().frame);
const s3=createStore({file:join(dir,'fresh.json')}); await s3.load();
console.log('fresh seeded',s3.seeded());
rmSync(dir,{recursive:true,force:true}); console.log('SMOKE OK');
"
```

门禁（发版前）：

```bash
cd "/c/Users/Administrator/Documents/dsh-matrix-todo"
node _gate_run.mjs "C:/Users/Administrator/Documents/dsh-matrix-todo/dsh-matrix-todo" _gate_report_matrix.json
```

本地重载插件（改过 `index.js`/`lib/` 之后必须；只改 `client.js` 走 HMR 即可）：

```text
plugin_manager set_bundle target=dsh-matrix-todo enabled=false
plugin_manager set_bundle target=dsh-matrix-todo enabled=true
```

## 4. 发布流程（简版）

1. 改 `package.json` 版本 + 追加 `CHANGELOG.md` 条目。
2. 跑第 3 节全部校验 + 门禁（要 0 error；`client-double-load`/`tool-none-registered`/`unscoped-name` 是已知误报）。
3. `npm pack --dry-run` 记下 shasum（产物应为 11 个文件）。
4. `git add -A && git commit && git tag -a vX.Y.Z && git push origin main vX.Y.Z`。
5. `npm publish --access public`；首发/带 2FA 时 registry 可能先出现 `0.0.0-stage` 或延迟数十秒，轮询 `npm view dsh-matrix-todo version` 与 `dist.shasum` 一致即可。
6. `gh release create vX.Y.Z`（gh 在 `%LOCALAPPDATA%\Programs\gh\bin\gh.exe`）。
7. 回来更新本文件第 1 节与第 6 节。

完整版见技能 `dsh-plugin-publish`（含市场条目 schema 与 PR 要求）。

## 5. 关键设计与坑

- **不要加模块级「只加载一次」守卫**：`client.js` 整个工厂会在 HMR / 禁用再启用时用新 rev 重新执行，永久 guard 会让面板再也注册不上。门禁的 `client-double-load` 告警是误报，1.0.1 专门撤销过一次。
- **改完版本号 `git status` 可能说没动**：ops 写文件会保留 mtime，而 `1.1.1`→`1.1.2` 是同长度替换，git 的 stat 缓存据此认为 `package.json` 未变，连 `git add -A` 都不会把它放进索引（表现为 commit 里版本还是旧值）。核对：`git rev-parse :package.json` vs `git hash-object package.json`。不等就 `git hash-object -w package.json`，再 `git update-index --add --cacheinfo 100644,<hash>,package.json`，然后 `git cat-file -p :package.json` 确认版本行；提交前 `git diff --cached --stat` 应当是三个文件。注意 `hash-object` 不带 `-w` 只打印哈希不落库，直接拿它喂 `--cacheinfo` 会得到 `invalid object ... Error building trees`。
- **registry shasum 不一定等于本地 pack shasum**：1.1.1 本地 pack 是 `9cff586e71212380e10a720db2c032d9e118c10f`，registry 却是 `2b175bd3982f1cfc9f94893a53783fae15eca593`（npm 会重排 tarball）；1.1.2 两者一致（`491b6fe24aa56297b3b06c30dfa4a9b49966ab50`）。不一致不代表发错，先比 `dist.unpackedSize`（135755）与文件数（11）。
- **`publish_gate` 工具不在当前 SDK 时**：跑 workspace 根的 `_gate_run.mjs`，它用绝对 `file:///C:/Users/Administrator/.dsh/profiles/desktop/node_modules/@bushizhanghan/dsh-publish-gate/lib/engine.js` 引引擎（裸包名在本工作区解析不到），组装顺序镜像插件 `index.js:142-185`：`runStaticChecks` + `runArtifactChecks` + `checkTestRun` + `checkVersionTaken` + `straySeverities` + `renderReport`。git 相关告警依赖 `origin/main`，所以**先 push 再跑门禁**，否则 `git-tag-elsewhere` 会拿旧远端头报假警。
- **数组顺序即显示顺序**：`reordered === false` 时列表按 `createdAt` 倒序派生；首次 `reorder` 后置 `true` 并持久化。`reorder` 必须先校验 `beforeId` 再改数组（早期版本先 splice 后校验，抛错会丢行）；`beforeId === id` 视为原位 no-op。
- **侧栏名称不是响应式的**：`label` 是 thunk，改名后必须 `dispose` 再 `ctx.slots.register`（`mountSidebarRow` 里已封装），否则侧栏文字不变。
- **侧栏标题由 Host 渲染，插件只能「借道」上色**：`sidebar.panellist` 的 label 只是文本，真正的行 DOM 在 Host 的 `SidebarRoot` 里（class 是 hashed，不能依赖）。做法是在行尾 `sidebar.panellist.trailing` 放一个 `display:none` 的 marker，把 `data-ez-due-tone="red|yellow"` 写到 marker 上，再由全局样式 `button:has([data-ez-due-tone="red"])>span:nth-child(2):not([id])` 给标题上色；`:not([id])` 用来排除 trailing 节点自己的 `id`（`aria-describedby` 目标）。Host 侧栏结构若变，必须用真浏览器复验红/黄/恢复三态。
- **侧栏提醒要与面板双向同步、且防旧响应**：`TodoPage.applyResult` 在 `list`/`seed`/每次 mutation 后都调用 `adoptTodos`，sidebar marker 自己也会拉 `list`；两个来源共用 `sharedTodos`/`sharedRevision`，`refreshDueFromHost` 发现 revision 已变就丢弃慢响应（否则刚完成的行会被旧列表重新染红）。30s 轮询或页面重新可见时用缓存的 `sharedTodos` 重新按 `todayKey()` 计算，跨午夜不需要额外请求；`test/sidebar-due.test.mjs` 覆盖这些路径。
- **测试放 `test/` 且 `scripts.test` 用裸 `node --test`**：publish-gate 的 `checkTestRun` 只在仓库存在 `test/` 目录时才真的执行测试（`checkTests` 虽认 `tests/`，但那样门禁不会跑）；Node 22+ 把 `node --test test/` 的位置参数当模块路径会报 `MODULE_NOT_FOUND`，所以脚本保持 `"test": "node --test"`。
- **截止日期不用原生 `<input type="date">`**：需要「单击预览、双击确认并创建」，原生控件做不到，所以 `DatePickerPanel` 完全自绘（单击 `onPick`、双击 `onCommit`、外点/Esc 关闭、空间不足向上翻转）。
- **鼓励浮窗以面板为基准**：`.ez-toast` 是 `position:fixed` + `translate(-50%,-50%)`，`left/top` 由 `pageRef.getBoundingClientRect()` 的中心算出；不要改回 `left:50%`，那是窗口中心（对右侧面板偏左上）。
- **设置写盘要防抖 + 脏标记**：`settingsDirty` + 350ms 定时器，避免「保存设置的请求」和「同时返回的 todo 响应」互相覆盖。
- **两处 `DEFAULT_SETTINGS` 必须同步**：`lib/store.js:20` 与 `client.js:36`；改默认值（例如固化新视觉）时一起改，否则首次渲染与落盘值不一致。
- **不要直接改运行中的数据文件**：先 `set_bundle enabled=false` → 写 `todos.json` → `enabled=true`，`apply()` 里的 `store.load()` 会重读。HTTP 接口对非 GUI 请求返回 403（同源护栏，预期行为），不要试图绕过。
- **引导待办由 Client 生成文案**：Host 不知道 UI 语言；`list` 返回 `seeded`，Client 在 `seeded === false && todos.length === 0` 时调 `seed`。Host 侧 `seeded` 只写一次；旧数据文件（有行但无该字段）视为已引导，升级不会重复插入。
- **样式只用 `--dsw-alias-*` token**：极简风靠 token + `color-mix`，不要写死颜色；象限底色的 `tint: 'soft'` 就是从 token 混色。
- **市场分类只由市场条目的 `category` 决定**：站点标签在 awesome-dsh-plugin 的 `site/locales.mjs` 里映射（`ui → UI Enhancements`、`tools → Tools & Capabilities`、`dev`/`workflow`/`git` 等同理）。分类写错与 npm 版本无关，只能改上游仓库 `data/plugins/<owner>__<repo>.yml` 再开 PR；本地副本放在工作区根，别只改本地。
- **locale JSON 只有 meta**：新增 UI 文案加在 `client.js` 的 `EN`/`ZH`，并保持两边键集合一致（各 87 键现状）。
- **卫生**：`lib/` 内所有用户输入在改内存前 sanitize；写盘失败进入 `sealed` 状态，避免损坏文件被覆盖。

## 6. 已知限制与下一步候选

- [x] **市场分类修正 PR #14477 已合并**（2026-11 前后）：条目 `category` 现为 `tools`。账号改名后条目已迁到 `wzvx__dsh-matrix-todo.yml`（重命名 PR **#16540** 已合并，2026-11-18，见第 1 节）。
- [x] **测试已入库**：`test/sidebar-due.test.mjs`（10 项）覆盖双 eval、注册与样式、红/黄/无三态、完成行忽略、面板→侧栏同步、慢响应保护、跨午夜与关→开重注册；store 冒烟仍是第 3 节临时脚本，可后续固化成 `test/store.test.mjs`。
- [x] **1.2.0 已发布**（2026-12-29）：发布提交 `3d902ed`，tag `v1.2.0`，npm `1.2.0`（shasum `37a30d1d5e49c305814460dfd98231c489b84a9d`），GitHub Release 已建；市场条目 `wzvx__dsh-matrix-todo.yml` 已存在且无 `version` 字段，本次不需要市场 PR。
- [ ] **侧栏折叠时不显示文字**：颜色提醒只作用于展开状态的标题；若折叠成图标栏也想提醒，需要再给 glyph 上色或加角标（Host DOM 结构见第 5 节）。
- [ ] `seed` 的 Host 侧护栏只认 `seeded` 标志：若某天出现「文件有 todo 但 seeded 为 false」的中间态（例如外部手写数据），Client 因 `todos.length > 0` 不会触发，但直接调接口仍可追加。如需更强保证，可在 `store.seed()` 里也加 `state.todos.length > 0` 的短路。
- [ ] 待办上限 500 条（`MAX_TODOS`），超出返回 `invalid-input`；面板未做专门的「已达上限」提示，只在消息区显示错误。
- [ ] 数据无导入/导出与多 profile 合并能力；跨机器迁移靠手动拷贝 `todos.json`。

## 7. 新 session 开场清单

1. 读本文件 → `CHANGELOG.md` 最近两条 → `git log --oneline -10`。
2. 跑第 3 节的语法/字典/CSS/store 冒烟与 `npm test`，确认数字与第 1 节一致；不一致以实际为准并更正本文件。
3. 确认线上状态：`npm view dsh-matrix-todo version`、`git status --porcelain`（发版后应为空；开发中按第 1 节记录工作区状态）。
4. 确认本地插件行状态：profile `package.json` 的 `link:` 指向本目录，面板 `main` 与侧栏 `sidebar.panellist` 均 active。
5. 问清本次任务属于「功能迭代 / 修 bug / 发版 / 市场运营」哪一类，再动手。
6. 收工时更新第 1、6 节，并把新踩的坑补进第 5 节。
