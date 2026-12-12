# Clawd for Codex

Clawd 戴着耳机陪你写代码。鼠标悬停时，它会跳起来送你一颗粉色爱心。有未读结果时，它就换上绿色邮差帽，从邮包里掏出一封信。

| 正在工作 | 鼠标悬停 | 有未读结果 | 等待输入 |
| :---: | :---: | :---: | :---: |
| ![耳机、音符和敲击火花](previews/running.gif) | ![跳跃和粉色爱心](previews/jumping.gif) | ![绿色邮差帽和未读信封](previews/review.gif) | ![翻转的沙漏](previews/waiting.gif) |

[九种动作预览](previews/all-states.gif) · [十六方向视线](previews/look-loop.gif) · [完整图集](spritesheet.png)

## 从本仓库安装

本 fork 使用独立 ID `clawd--koinzhang`，显示名为 `Clawd`。安装前请确认你使用的是 [koinzhang/clawd-codex-pet](https://github.com/koinzhang/clawd-codex-pet) 的代码。

在仓库根目录使用 Node.js 20.9 或更高版本和 npm 构建。

```sh
npm ci
npm run build
```

首次安装到 macOS 或 Linux 的本地 Codex 宠物目录时，运行以下命令。目标目录已存在时，第二个 `mkdir` 会停止复制，保留已有文件。

```sh
pets_dir="${CODEX_HOME:-$HOME/.codex}/pets"
pet_dir="$pets_dir/clawd--koinzhang"
mkdir -p "$pets_dir" &&
  mkdir "$pet_dir" &&
  cp build/codex/pet.json build/codex/spritesheet.webp "$pet_dir/"
```

在 Codex 的宠物设置里选择 Clawd。可通过含有「绿色邮差帽」的描述识别这个版本。上述命令只写入本地目录，已迁移到账号的同名宠物不会随之更新。

## 修改动画

- 在 [svg/](svg/) 中编辑独立的 SVG 帧。动作帧从 `00.svg` 开始编号。左跑由 `running-right` 水平镜像生成。
- [animation.json](animation.json) 定义行号、帧数、每帧时长和视线偏移。第 9、10 行的 SVG 以角度命名，从正上方开始，每次顺时针转 22.5°。
- [package/pet.json](package/pet.json) 维护宠物 ID、显示名和描述。两个包共用这份清单。自定义字段 `repository` 记录源码仓库地址，Codex 界面不会显示该链接。

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 渲染 SVG，校验图集，把结果写入 `build/` |
| `npm run preview` | 重新构建，在 `build/previews/` 生成各动作、视线循环和总览 GIF |
| `npm run sync` | 校验通过后更新仓库中的 `spritesheet.png`、`package/spritesheet.webp` 和 `validation.json` |
| `npm test` | 从源码重建，核对已跟踪的图集和报告，测试布局、镜像、空帧及边缘像素检查 |

修改动画后，先看 `build/previews/` 里的动图，再运行 `npm run sync` 和 `npm test`。需要更新 README 预览时，把对应的 GIF 从 `build/previews/` 复制到 `previews/`。历史对比图保留各次修改时的画面。

## 图集格式

v2 图集为 1536 × 2288 像素，分成 8 列、11 行，每格 192 × 208 像素。9 种动作共 57 帧，另有 16 个视线方向。

| 构建产物 | 用途 |
| --- | --- |
| `build/codex/` | 本地安装包，包含清单和无损 WebP。73 个有效格，其余 15 格透明 |
| `build/spritesheet.png` | 与本地安装包逐像素一致的透明 PNG |
| `build/pet.json` 和 `build/spritesheet.webp` | 社区网站格式，按从 0 开始的索引，在第 0 行第 6 列多放一帧静止姿势 |
| `build/validation.json` | 当前构建的图集尺寸、有效格数、最小边距及文件 SHA-256 |

## 来源与授权

本项目基于 [godxxy1229/clawd-codex-pet](https://github.com/godxxy1229/clawd-codex-pet) 的 SVG 动画制作。Clawd 角色版权归 [Anthropic](https://www.anthropic.com) 所有。这是非官方作品，使用前请阅读[原作权利声明](ARTWORK-NOTICE.txt)。
