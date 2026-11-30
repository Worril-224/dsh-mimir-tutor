# Mimir 导师 · DeepSeek Harness 0.2.2 移植

> 这是**非官方社区移植**，不是原作者发布。原项目、原始预设、教学法与索引资料全部列在下面，请先读这一节。

## 来源与署名（请先读）

### 1. 原作者与原项目

- **原作者**：**tommyhedgerow**（GitHub）
- **原仓库**：<https://github.com/tommyhedgerow/Mimir>
- **当前状态**：截至 2026-11-13，原仓库与 `tommyhedgerow` 账号均不可公开访问（返回 404）。本仓库是根据作者公开发布的预设包做的 **DSH 0.2.2 兼容移植**，不是原作者发布，也不代表作者认可。

### 2. 原始预设（DSH Desktop Preset 广场）

本移植以 Preset 广场上由 **citruswizard** 发布的 `.dshpreset` 为源包：

| 条目 | presetId | 大小 | SHA-256 | 备注 |
| --- | --- | --- | --- | --- |
| [Mimir 导师（简体中文）](https://dshdesktop.com/preset/zh/p/mimir-tutor-simplified-chinese-51a04d) | `mimir-tutor-zh` | 69,874 B | `7714fb49fded8d21774dbbda7115bcdc05e7914c13f5318b94233e40f867417a` | 本仓库的主要源包；9 个技能 + 7 个组合声明，不含课程栏插件 |
| [Mimir 导师（完整变体）](https://dshdesktop.com/preset/zh/p/mimir-tutor-chinese-582526) | `mimir-tutor-zh` | 131,883 B | `2f4e77c3e2a1b0c563bddf28bcc5b813f79e7709599e5a354b8209fc5742fb4d` | 额外包含 `preset/lesson-pane/`（host.mjs + 浏览器 bundle）；本移植参考了它的结构，但没有移植课程栏 |
| 英文版 `mimir-tutor-english-5e09de` | `mimir-tutor` | 62,099 B | — | 同广场的英文变体，仅作对照 |

两个源包的 `sourceDshVersion` 都是 `0.1.2-rc.1`，导出时间为 2026-09-17 / 2026-09-19。同广场还有葡萄牙语等变体，未逐一列出。

### 3. 教学法来源

- **amosblomqvist/learn** — <https://github.com/amosblomqvist/learn>（"My AI learning system"）
- 原预设的 `mimir-teaching` 等技能明确说明其方法建立在这个项目之上：**先讲无条件真理**，并追问 **"我当初怎么可能自己发现这件事？"**，顺序是探测 → 计划 → 讲授。
- 该仓库未声明许可证；本仓库只引用其教学理念，没有复制其代码。

### 4. 插件索引与资料页

- DeepSeek Harness 插件导读：<https://deepseekharness.io/zh/plugins/mimir/>
- DSH Get：<https://dshget.com/plugins/tommyhedgerow/Mimir~h~mimir-skin>
- FindHarness：<https://findharness.com/zh/plugins/tommyhedgerow-mimir-preset-mimir-skin>
- dsh-market：<https://dshmarket.com/zh/p/tommyhedgerow/Mimir--preset-mimir-skin/>
- dshfind（education 分类）：<https://dshfind.com/zh/plugins/t/education>
- awesome-dsh-plugin：<https://github.com/hnjm/awesome-dsh-plugin>
- 平台本身：<https://github.com/deepseek-ai/deepseek-harness>

这些页面只用于确认来源与描述，不构成对任何行为的背书；页面内容可能随时变化。

### 5. 本仓库做了什么

本仓库**不是**原仓库的镜像，而是按 DSH `0.2.2-rc.2` 的 agent preset 机制重写的移植：

- 六个专家子代理原本用 `persona` / `toolFilter` 内联在 `tool-subagent` 行里；0.2.2 已明确拒绝这两个字段。本移植把它们拆成六个**独立的 agent preset**，导师通过 `agentPreset:` 引用。
- 删除 0.2.2 已不存在的 `@deepseek-ai/dsh-tool-subagent-control/list-agents` 行（该工具改由 control 主插件注册）。
- 删除 `backgroundMode` / `enableRunInBackground`；技能里的委派语义改为异步 + `wait_agent`。
- 删除 `{{cwd}}` 提示词变量（0.2.2 只注册 `model` / `provider`，未知变量会让系统提示组装直接抛错）。
- 课程板从缺失的 `mimir_board` 工具 / `lesson-pane` 浏览器插件改为**对话内 markdown 课程板**。
- 技能随包发布，`customSkillDirs` 用 `createRequire(baseUrl).resolve(...)` 定位。
- 原仓库缺失的 `Learn/` 模板与 `Tools/` 脚本，在 `vault-scaffold/` 里按技能中的字段约定重建。

### 6. 许可与版权

- **原插件**：据 dshget 条目标注为 **MIT**；原始 `.dshpreset` 的 `manifest.json` 本身没有许可证字段。若原项目实际采用其他许可，以原项目为准。
- **本仓库**：以 **MIT** 发布，见 [LICENSE](LICENSE)。
- **`skills/`**：是原预设文本的衍生作品，版权归原作者 tommyhedgerow；本仓库只做了 0.2.2 语义所需的最小改写。
- **`cordis.patch.yml`、`index.js`、`README.md`、`vault-scaffold/`**：0.2.2 兼容改写与重建由本仓库维护者（Worril）完成。
- **amosblomqvist/learn**：未声明许可证；仅引用教学理念，不复制代码。

### 7. 非官方声明与下架

本仓库与 tommyhedgerow、citruswizard、DeepSeek 官方均无隶属关系。社区配方未经 DSH 官方安全审计，安装第三方代码等于在你的机器上运行它，风险自负。

如果原作者认为本仓库的署名、许可或使用方式有问题，请开 issue，我会立即调整、补正或下架。

---

## 这是什么

一个 DSH **bundle**，安装后向当前 profile 注册 **8 个 agent preset**：

| preset id | 名称 | 作用 |
| --- | --- | --- |
| `mimir-tutor` | Mimir 导师 | 主导师：探测 → 计划 → 逐节点讲授；9 项方法技能 |
| `mimir-leader` | Mimir · Leader | 独立于导师的调度者：开启多个导师会话、写每个会话的第一句话，按申请顺序串行化共享文件写入，并可绑定 GitHub 仓库跨机器同步 |
| `mimir-researcher` | Mimir · 核查员 | 维基百科优先、8 次调用上限的事实核查 |
| `mimir-cartographer` | Mimir · 制图员 | 规划前测绘主题的依赖结构 |
| `mimir-diagram-maker` | Mimir · 绘图员 | 把图写进 `Learn/Viz/` |
| `mimir-examiner` | Mimir · 出题员 | 探测题、检查题、复习题 |
| `mimir-sophist` | Mimir · 诘问者 | 对抗性攻击主张或课程计划 |
| `mimir-librarian` | Mimir · 管理员 | 维护会话、概念、图谱、复习队列 |

六个专家是独立的 agent preset，导师通过 `tool-subagent` 的 `agentPreset:` 引用；`maxDepth: 1` 保证专家不能再往下递归。`mimir-leader` 不教课，也不写学习内容；它只调度导师会话。

## 教学深度与题目规范（v1.1）

这一版专门解决“每个节点讲得太简略、题目描述太模糊”的问题：

- **每个节点按七件事展开**：这一步得到什么、接在哪里、精确定义、为什么必然如此、一个完整例子、常见误解与边界、小结与桥。初学者节点通常 4–8 段（约 400–800 字），纯定义节点也不少于 2–3 段；宁可讲透一个节点，不把三个节点压成一段。
- **每道题题干自足**：给情境、已知、求；一题只考一个点；问法明确。
- **符号、单位、缩写、约定在题干后单独一行 `注：` 解释**，不塞进选项，例如 `注：ρ 为密度（kg/m³）；1 kPa = 1000 Pa；结果保留一位小数`。
- **选项仍然只放主张**、平行、等长；每个错选对应一个真实错误。
- **`subagent_examiner` 的输出扩展**为 `题干 / 注 / 选项 / 正确 / 诊断 / 解析` 六个字段。
- **复习题**同样按这套题干规则：自足、符号注释、不用“上节课那个”指代。

> v1.1 只改教学与出题规范；0.2.2 兼容性、7 个预设、安装方式不变。

## 知识点暂存格（v1.2）

`Concepts/` 现在按“学到了哪一步”分三层，文件夹本身就是进度条：

```text
Learn/Concepts/
├── 待学习/     刚引入、还没通过检查的概念——学完移出去
├── 待复习/     到期要复习的概念——复习完移回去
└── *.md        已经检查通过的概念
```

- **新节点先写进 `待学习/`**：概念笔记一建出来就在暂存格里，`status: seed`。
- **检查通过就移出去**：该节点的检查确实通过后，把笔记移回 `Learn/Concepts/`——节点一落地就移，不留到会话末尾。没通过、或复习失手的，留在暂存格里，修好再移。
- **到期复习先进 `待复习/`**：`review_due` 到了，复习前移进去；结果追加进 `retrievals:`、重排期之后再移回。复习完还躺在 `待复习/` 是明确的不合格状态。
- **双链一律写裸 `[[笔记名]]`**，不要写带文件夹的路径，移动后链接才不会断。
- 管理员（`subagent_librarian`）没有移动文件的能力，它在报告里点名“源路径 → 目标路径”，由导师执行移动。

打包的 `vault-scaffold` 已经带好这两个子文件夹；已有库请手动补建（空文件夹在 Obsidian 里不显示，建好之后放一篇笔记进去即可看到）。

## 一个模块一个会话（v1.3）

长课程不再挤在一个会话里。模块讲完（或学习者说"先到这里"）时，导师先写完回，再调用新工具 `mimir_new_session` 开下一个会话：

- 新会话与当前会话**同一工作目录、同一"Mimir 导师"预设**，标题直接设成「模块 · 本次目标」（如 `机器学习 · 线性回归`）；
- 旧会话不删——它已经写完回，正好当这一模块的档案；
- 会话列表因此就是课程目录：复习某个模块时按标题找，不用翻几十轮对话。

为什么值得这一步：每个会话只装一个模块，每轮上下文只付这一份钱；三个模块挤在一起，每轮都要重读前面所有模块的历史。工具只建会话、设标题，**不替学习者发第一条消息**。

实现：`session-tool.js`（只依赖 `node:crypto`，避免从 profile 解析 Harness 包），在 `mimir-tutor` 预设里挂一行工具 `mimir_new_session`；它通过 Host 的 `agents.create` + `agentPresets.mount` 建会话，用 `sessionTitle.rename` 设标题。

## Leader 模式（v1.4+）

`mimir-leader` 是一个**独立于导师之外**的预设。它不讲课、不写学习笔记，只做三件事：

1. **开导师会话**：用 `mimir_leader_open` 建一个同工作目录、`mimir-tutor` 预设的会话，设置标题，并**由 Leader 写它的第一句话**。导师看到的第一条消息就是 Leader 写的模块简报：目标、范围、依赖、写回要求、结束报告格式。工具会自动补上调度约定（不要自己开新会话、共享文件先申请写锁、结束写模块报告）。
2. **调度导师**：`mimir_leader_list` 看状态，`mimir_leader_read` 读最近对话，`mimir_leader_wait` 等一个回合结束，`mimir_leader_send` 发后续指令（`steer` 可中途纠偏），`mimir_leader_stop` 中止跑偏的回合。
3. **串行化共享写入**：`mimir_shared_lock` 是一把**全局 FIFO 写锁**。导师写共享文件（`🌱 学习索引.md`、`学习者档案.md`、`学习清单.md`、`术语表.md`、`阅读清单.md`、`Reviews/复习队列.md`）之前先 `action=acquire` 排队，按申请顺序拿到锁后再读、再写，写完 `action=release`。锁在回合结束、会话关闭、180 秒超时或 Leader 强制释放时自动回收。**这条检查是强制的**：没有锁时，普通 `write` / `edit` / `apply_patch` 直接写这些文件会被拒绝，而不只是 `mimir_shared_lock` 一个工具的约定。
4. **跨机器同步**：`mimir_leader_sync` 可以绑定一个 GitHub/Git 仓库，把 `Learn/` 和 `Tools/` 同步到别的机器；详见下一节。

默认建议同时最多 **3 个**导师会话。模块之间没有依赖时可以并行；有依赖时，Leader 按依赖顺序开。学习者在左侧会话列表里切换到各个导师会话上课，在 Leader 会话里看总进度。

为什么不是让导师各自读写：多个会话同时改同一个学习清单或复习队列，后写的会覆盖先写的；锁让它们按申请顺序依次写入，读到的也是上一个导师写完的版本。

> 工具只负责开启会话和发第一句话，不会替学习者回答导师的问题。导师在自己的会话里提问，学习者切过去回答。
>
> 导师名册自 v1.6.0 起持久化在 `$DSH_HOME/storages/mimir-tutor/leaders.json`，Host 重启后仍能列出；写锁队列仍只在进程内。重启后旧导师会话的对话和笔记都在磁盘上，但 Leader 不能在本次运行里调度它们——`mimir_leader_list` 会把它们标成 `offline`，需要时直接打开旧会话。

### 新导师会话的权限（v1.7+）

插件开的导师会话默认用**「工作区内修改」**。想换成**「自动授权」**（`auto`，由 Auto review 集成逐次审核工具调用），改插件自己的配置文件即可：

`$DSH_HOME/storages/mimir-tutor/config.json`（macOS 默认是 `~/.dsh/storages/mimir-tutor/config.json`）：

```json
{ "tutorPermission": "auto" }
```

- **每次开会话时重新读取**：改完下一次 `mimir_leader_open` / `mimir_new_session` 就生效，不用重启、不用改 YAML。
- 取值：`workspace-write`（工作区内修改，默认）、`auto`（自动授权）、`danger-full-access`（完全访问，谨慎），也可以写你配置过的其它预设名；中文别名 `工作区` / `自动授权` 同样接受。
- 临时一次性切换：环境变量 `MIMIR_TUTOR_PERMISSION` 优先于文件。
- 生效的权限会写进 `mimir_leader_open` / `mimir_new_session` 的返回文案，方便核对。
- 目标预设在当前部署不可用（例如没挂 Auto review 却要 `auto`）时保持默认权限，工具照常返回，不会因此开不了课。
- 为什么不用 `cordis.patch.yml`：这两个工具行在预设的嵌套 `plugins` 里，profile 根层 patch 按 id 改不到它们（会报 `entry not found`）。

## 跨机器同步（v1.5）

`mimir_leader_sync` 让 Leader 把一个学习库绑定到 Git 仓库（GitHub、GitLab 或自建 Git 都行），在另一台机器上克隆并继续用。

四个动作：

- `status`：查看远程、分支、未提交改动和 ahead/behind，不改文件。
- `bind`：现有库第一次绑定。在库根目录的 Leader 会话里 `action=bind remote=<私有仓库地址> branch=main`。新建仓库默认只跟踪 `Learn/`、`Tools/` 和 `.gitignore`；个人笔记、`.obsidian/` 工作区设置和 `Learn/` 之外的附件不会自动上传；`Learn/` 里的内容（包括图）会同步。要扩大范围，自己改 `.gitignore`。
- `clone`：新机器。在一个空的库目录里开 Leader 会话，`action=clone remote=...`；工具把仓库克隆到当前目录。
- `sync`：日常同步。先确认本 Leader 的导师都空闲；工具持有共享写锁，然后 `git add/commit` → `pull --rebase` → `push`。

安全边界：

- 工具只允许操作 Leader 工作目录内的路径，并要求该目录就是仓库根；不会同步父目录里的其他仓库。
- 同步前会拒绝仍在运行的导师；同步期间持有共享写锁，防止导师在 rebase 中间写共享文件。
- 默认只跟踪 `Learn/` 和 `Tools/`；如果库原来已经是 Git 仓库，`bind` 沿用它的 `.gitignore`，不会替你改写忽略规则或提交；`sync` 会按现有 `.gitignore` 提交。先看 `status` 再 `sync`。
- 冲突时 `pull --rebase` 失败，工具列出冲突文件并执行 `rebase --abort`，本地提交保留；不会自动选边。
- 认证用本机 Git 的 SSH key / credential helper；工具不会弹窗要密码，也不保存 token。HTTPS 需要代理时，给 Git 配 `http.proxy`，或改用 SSH。
- 学习资料建议用私有仓库；工具不会替你创建 GitHub 仓库，先在网页上建一个空仓库。

示例：

```text
用 mimir_leader_sync 绑定我的私有仓库 https://github.com/me/learn-vault.git，分支 main。
```

首次 push 后，在另一台机器上建一个空目录，开 Leader，`clone`；之后每天 `sync`。不要在两台机器上同时 sync 同一分支。

## 安装

要求：DSH `0.2.2-rc.2` 或兼容的 0.2.x。

```text
plugin_manager  action: install_bundle  target: /绝对路径/dsh-mimir-tutor
```

或从 npm 安装（发布后可用；DSH 的插件页可以比较 registry 版本）：

```text
plugin_manager  action: install_bundle  target: dsh-mimir-tutor@1.7.1
```

或：

```bash
dsh plugin --profile web add dsh-mimir-tutor@1.7.1
```

从 GitHub 安装（开发版）：

```bash
dsh plugin --profile web add github:Worril-224/dsh-mimir-tutor#v1.7.1
```

安装后重启 Host（Desktop 重开应用或 `dsh web`），新会话的预设选择器里会出现 **Mimir 导师** 和 **Mimir · Leader**。

> 从 npm 安装时，后续版本可以被 DSH 的插件页发现并更新；从 GitHub 安装（无论浮动分支还是 pinned commit）不会出现在自动更新列表里，需要用新的 commit/tag 重装。若你的 npm 配置使用国内镜像，镜像可能比 npmjs 晚一段时间同步。

> 如果目标 profile 里已有 `git+https://` 依赖且当前网络拉不动 GitHub，`install_bundle` 的 pnpm 阶段可能失败在那些依赖上（不是本包）。这时可以先把本包软链进 `~/.dsh/profiles/<profile>/node_modules/dsh-mimir-tutor`，再用 `plugin_manager action: set_bundle target: dsh-mimir-tutor enabled: true` 启用；详见 [vault-scaffold/README.md](vault-scaffold/README.md) 的说明。

## 使用

1. 把 `vault-scaffold/Learn` 和 `vault-scaffold/Tools` 复制到你的 Obsidian 库根目录（和 `.obsidian/` 同级）。
2. DSH 新建会话：**工作目录 = 库根目录**，预设选 **Mimir 导师**，权限建议 `workspace-write`。
3. 开场：

```text
我想系统学「真菌学入门」。我的背景：只记得高中生物，没学过分类学。
请先探测我已经会什么，不要直接开讲；然后给我一张依赖图计划，等我确认后再一个节点一个节点地讲。
库已经按 vault-scaffold 建好，Tools 也在，可以直接用。
```

4. 它会先探测、再给依赖图、等你点头后逐节点讲授，并往 `Learn/Sessions/`、`Learn/Concepts/` 等写回。

如果想让多个模块并行，再开一个会话：**工作目录相同，预设选 Mimir · Leader**，然后：

```text
我想把「概率论入门」分成条件概率、随机变量、极限定理三个模块并行学。
我的背景：会集合和古典概型，没学过随机变量。
请先给我模块拆分和依赖顺序，等我确认后开导师会话；共享文件用写锁排队。
```

Leader 会先和你确认拆分，再为每个模块调用 `mimir_leader_open`，写好第一句话并开一个「Mimir 导师」会话。你切到对应会话上课，回到 Leader 会话看进度。默认最多并行 3 个；模块有依赖时它会按顺序开。

> 列表里还会出现 6 个 `Mimir · …` 专家子预设，那是给导师内部委派用的，不需要手动选；`Mimir · Leader` 是独立调度入口，需要并行上课时手动选它。

## 与 0.1.2 原版的差异

| 方面 | 原版（0.1.2-rc.1） | 本移植（0.2.2） |
| --- | --- | --- |
| 专家人格/工具白名单 | `persona` / `toolFilter` 内联在 `tool-subagent` | 拆成 6 个独立 preset，`agentPreset:` 引用 |
| `list-agents` | 单独的 `tool-subagent-control/list-agents` 行 | 删除；control 主插件已注册 |
| 委派模式 | `backgroundMode` / `enableRunInBackground` | 字段已移除；所有调用异步，结果走完成通知，必要时 `wait_agent` |
| 提示词变量 | 使用 `{{cwd}}` | 已移除（0.2.2 会拒绝未知变量） |
| 课程板 | `mimir_board` 工具 / `lesson-pane` 浏览器插件 | 对话内 markdown 课程板 |
| 技能目录 | 预设相对 `skills/` | 包内 `skills/`，经 `createRequire(baseUrl)` 定位 |
| 多会话调度 | 无 | 新增独立的 `mimir-leader` 预设；导师之间用 `mimir_shared_lock` 按 FIFO 串行写共享文件 |
| 跨机器同步 | 无 | `mimir_leader_sync` 绑定 Git 仓库，`bind`/`clone`/`sync` 跨机器同步 `Learn/` 与 `Tools/` |
| 模板与 Tools | 原仓库自带 | `vault-scaffold/` 重建；`vault-map.mjs`、`vault-chart.mjs` 为重新实现，发布/PDF/Anki 脚本未包含 |

## 验证状态

- 既有 7 个预设声明行已在 DSH Desktop `0.2.2-rc.2` 上注册，`fiberPhase: active`；v1.4.0 的 `mimir-leader`、v1.5.0 的 `mimir_leader_sync` 和 `leader` 技能已通过 YAML/语法校验与单元测试。
- 已用 `dsh --profile web --patch ./cordis.patch.yml --dump-config` 验证补丁可被 Loader 组合：8 个 preset 行全部展开，没有 parse/组合错误。
- `mimir_leader_sync` 的 bind/clone/sync/冲突/拒绝运行中导师等 6 个场景已用本地 bare 仓库实测（不依赖 GitHub 网络），共 15 个测试通过；**尚未在重启后的 Host 上实测**。
- 包结构、YAML、插件包名、技能目录表达式已静态校验。
- **完整的探测 → 计划 → 讲授流程请在目标环境按上面的“使用”步骤验证**；不同 DSH 小版本、不同库骨架都可能暴露差异。
- Leader 的会话创建、第一句话、FIFO 写锁、Git 同步和跨会话调度也需要在目标环境实测；不同 Host 的 `agents.create` / 会话恢复行为可能不同。
- 课程栏（lesson-pane）与 `publish-to-library.sh`、导出 PDF/Anki 的脚本**没有**移植。

## 仓库结构

```text
.
├── package.json          # bundle 清单（dsh.bundle.patch）
├── index.js              # 仅用于包解析的 ESM 入口
├── cordis.patch.yml      # 8 个 agent preset 声明
├── session-tool.js       # mimir_new_session：为下一个模块新开会话
├── leader-tool.js        # Leader 的开启/发送/查看/等待/停止/写锁工具
├── shared-lock-tool.js   # mimir_shared_lock：导师之间的 FIFO 共享写锁
├── sync-tool.js          # mimir_leader_sync：绑定 Git 仓库与跨机器同步
├── coordinator.js        # 跨 presets 共享的导师名册与写锁队列
├── skills/               # 10 项技能（含 leader 调度手册）
├── vault-scaffold/       # 配套的 Learn/ 模板与 Tools/ 脚本（可选）
├── README.md
└── LICENSE
```

`vault-scaffold/` 不属于插件包本体；`package.json` 的 `files` 不包含它，安装时不会进入 profile。

## 开发与重建

- `cordis.patch.yml` 由脚本从原 `.dshpreset` 的 `agent.cordis.yml` 生成，再做 0.2.2 改写；生成脚本不随仓库发布，避免把原始预设全文再分发。
- 重新安装：`plugin_manager action: remove_bundle target: dsh-mimir-tutor`，再 `install_bundle`。
- 提交改动前请至少跑一遍 `vault-scaffold/Tools/vault-map.mjs` 的示例库测试。

## Changelog

- **v1.7.1** — 修正权限配置的入口：这两个工具行在预设的嵌套 `plugins` 里，profile 根层 patch 按 id 改不到，所以 1.7.0 里的「改 `cordis.patch.yml`」实际不可用。改为读插件自己的 `$DSH_HOME/storages/mimir-tutor/config.json`（`{"tutorPermission":"auto"}`），每次开会话时重新读取，改完即时生效；`MIMIR_TUTOR_PERMISSION` 仍可临时覆盖，行内 `config.tutorPermission` 降级为出厂默认。
- **v1.7.0** — 新导师会话的权限可配置：插件行新增 `config.tutorPermission`（`workspace-write` 默认 / `auto` 自动授权 / `danger-full-access` …），并支持 `MIMIR_TUTOR_PERMISSION` 环境变量覆盖；创建后立即应用，返回文案回显生效权限。顺带修正 README 里「导师名册只在进程内」的过时说明。
- **v1.6.1** — 修复 D5：插件用 `ctx.agents.create()` 开的导师会话不登记进工作区，全部落在「未分组」。
  - 创建后调用 `ctx.workspaceRegistry.resolveByPath(cwd)` + `workspace.attachSession(sessionId)`；服务用 `ctx.get()` 懒读，缺失时静默跳过（headless / ACP 等没有工作区的部署照常加载）。
  - `mimir_leader_list` 对名单里的历史会话做一次惰性补登记，旧会话也能回到工作区分组。
  - 工具描述与返回文案不再写死「未分组」。
  - D6 确认为设计如此：`mimir_new_session` 的 `next` 只出现在返回的 note 里，不替学习者在新会话里发消息（参数说明已写明）。
- **v1.6.0** — 修复插件创建的导师会话「永远跑不完第一回合」：
  - 根因：交给 `agent.followup()` / `agent.steer()` 的消息少了 `role: 'user'`。DSH 的 DeepSeek 序列化器按 `role` 合并相邻消息，`undefined` 会与「还没有上一条」判为相等，随后解引用空值抛 `TypeError`，被适配器包成 `TRANSPORT`（11 ms 内失败、重试 5 次）。现在按 `createUserMessage()` 的完整形状构造消息（`id` + `role` + `content` + `source`）。
  - `ctx.agents.create()` 现在传 `agentOptions`：优先 `ctx.agentDefaultModel.currentSelection()`，取不到才用兜底常量，修掉 `has no provider/model`。
  - `mimir_leader_open` / `mimir_leader_send` 会等第一回合落定（默认 20 秒，`MIMIR_LEADER_WAIT_MS` 可调），把「完成／失败原因／仍在运行」如实写进 note，不再一律报「正在运行」。
  - Leader↔导师名单持久化到 `$DSH_HOME/storages/mimir-tutor/leaders.json`，Host 重启后仍能列出，不再只剩内存。
  - 新增回归测试：断言交给 `followup` 的消息必须带 `role: 'user'`；测试用临时 `DSH_HOME` 隔离持久化。
- **v1.5.0** — Leader 新增 `mimir_leader_sync`：`bind` 绑定 Git 仓库、`clone` 新机器空目录、`sync` 提交/拉取/推送；默认只跟踪 `Learn/` 和 `Tools/`，同步前拒绝运行中的导师并持有共享写锁，冲突时撤销 rebase；新增同步测试与技能说明。
- **v1.4.0** — 新增独立的 `mimir-leader` 预设与 `mimir_shared_lock`：Leader 开启并调度多个导师会话、写每个会话的第一句话；共享文件写入按 FIFO 申请顺序串行化，回合结束/会话关闭/180 秒超时/Leader 强制释放时自动回收；导师、管理员和技能同步写锁规则。新增 `leader` 技能。
- **v1.3.1** — 修正 `mimir_new_session` 依赖的服务名（`sessionTitle`，单数），此前该行报 `waiting for sessionTitles` 导致预设加载失败。
- **v1.3.0** — 新增 `mimir_new_session` 工具：模块结束时可新开一个同预设、同目录、标题已设好的会话，一个模块一个会话；讲授技能与人格规则同步。
- **v1.2.1** — `vault-map.mjs` / `vault-chart.mjs` 递归扫描 `Concepts/` 子目录，否则暂存格里的概念会被当成不存在。
- **v1.2.0** — `Concepts/待学习/`、`Concepts/待复习/` 两个暂存格：新节点先落待学习，检查通过移回；到期复习移入待复习，记录完再移回；技能、管理员简报与 vault-scaffold 同步。
- **v1.1.0** — 讲授按七件事展开；题干自足 + `注：` 注释；出题员输出扩展为六字段；复习题规范对齐。
- **v1.0.0** — 首个 0.2.2 移植版本。

## 许可证

[MIT](LICENSE)。`skills/` 的版权归原作者；详见上面的“来源与署名”。
