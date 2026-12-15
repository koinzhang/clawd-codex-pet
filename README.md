# Clawd for Codex

A pixel-art companion for your coding adventures.

**[Clawd V2 / V3 交互式预览器](previews/index.html)** · 下载 HTML 或在本地双击打开。两版图集都已内嵌，可离线使用。

| 版本 | 显示名 | 移动方向 | 每个动作 | 图集 | 预览 |
| --- | --- | ---: | ---: | --- | --- |
| V2 稳定版 | Clawd V2 | 左右 | 4～8 帧 | 1536 × 2288 | [动作](previews/v2/all-states.gif) · [完整图集](previews/v2/spritesheet.png) |
| V3 实验版 | Clawd V3 | 八方向 | 4 帧 | 1536 × 3536 | [动作](previews/v3/all-states.gif) · [完整图集](previews/v3/spritesheet.png) |

两个版本每格都是 192 × 208 像素，都支持 [16 个视线方向](previews/v3/look-loop.gif)。Clawd 看向光标时，头顶的三点对话气泡会随视线轻移，气泡尾巴始终指向 Clawd。V3 新增的六行分别用于向上、向下、右上、左上、右下和左下跑动。

Clawd 戴着耳机陪你写代码。鼠标悬停时，它会跳起来送你一颗粉色爱心。有未读结果时，它就换上绿色邮差帽，从邮包里掏出一封信。

| V2 与 V3 同步播放 | V3 八方向移动 |
| :---: | :---: |
| ![打字、送信、跳跃、等待和失败的双版本对比](previews/v2-v3.gif) | ![八种跑动姿势按移动方向排列](previews/v3/directions.gif) |

## 实时预览

预览器默认并排播放 V2 和 V3，也可以单独查看一个版本。两侧共用播放时钟，各自按配置中的帧时长播放。点击时间轴上的任意帧，两侧会暂停在同一时刻。

- 选择「跑动」，移动指针或点选方向。V3 支持八方向，V2 只左右跑动，面板会标出实际朝向。
- 选择「视线」，移动指针或点选角度，检查 16 个方向的气泡。点击「播放」可自动轮播。
- 切换深浅背景、80 px 宽度或播放倍速，检查细节和节奏。

修改动画时，在仓库根目录运行 `npm ci` 和 `npm run dev`，打开终端打印的地址。默认使用 [本地端口 4173](http://127.0.0.1:4173/)，占用时自动选择空闲端口。保存 SVG、版本配置或 `viewer/` 下的源码后，页面自动刷新，保留当前动作和播放位置。预览在内存中构建，不会改写分发文件。按 Ctrl+C 停止服务。

## 构建和安装

在仓库根目录使用 Node.js 20.9 或更高版本和 npm 构建。

```sh
npm ci
npm run build
npm test
```

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 自动发现 `config/vN.json`，逐个构建并校验所有版本 |
| `npm run build:v2`、`npm run build:v3` | 只构建选定版本，也可以运行 `npm run build -- v3` |
| `npm run dev` | 启动本地实时预览器，默认端口为 4173，可通过环境变量 `PORT` 修改 |
| `npm run preview` | 重新构建，生成交互预览 `build/index.html`、`build/vN/previews/` 的动图和 `build/v2-v3.gif` |
| `npm run sync` | 更新分发 WebP、预览 PNG、校验报告和离线预览器 `previews/index.html`。用 `npm run sync -- v3` 只更新 V3 和共用预览器 |
| `npm test` | 从 SVG 重建，校验已跟踪的产物、清单、行序、视线、边界和镜像 |

### 并行安装

两个版本使用不同目录和 ID。首次在 macOS 或 Linux 本地安装时，在已构建的仓库根目录执行以下命令。已有目录会保留。

```sh
pets_dir="${CODEX_HOME:-$HOME/.codex}/pets"
mkdir -p "$pets_dir" &&
for version in v2 v3; do
  src="build/$version/codex"
  id=$(node -p "require('./$src/pet.json').id") || break
  if [ -e "$pets_dir/$id" ]; then
    echo "Skipping existing $id"
    continue
  fi
  mkdir "$pets_dir/$id" && cp "$src/pet.json" "$src/spritesheet.webp" "$pets_dir/$id/" || break
done
```

在 Codex 宠物设置中选择 Clawd V2（`clawd--koinzhang`）或 Clawd V3（`clawd-v3--koinzhang`）。本地文件不会自动更新已迁移到账号的宠物。

### 产物和路径迁移

原先的 `build/codex/` 已迁至 `build/v2/codex/`，原先的 `package/pet.json` 已迁至 [package/v2/pet.json](package/v2/pet.json)。在下表中将 `vN` 换成具体版本号。

| 路径 | 内容 |
| --- | --- |
| `build/vN/codex/` | 本地安装用的清单和无损 WebP |
| `build/vN/` | 分发清单和 WebP、本地图集 PNG、校验报告 |
| `package/vN/` | 仓库中的源清单和分发 WebP。自定义 `repository` 字段记录源码地址 |
| `previews/vN/` | 完整 PNG 和动图。V2 的历史对比图保留当时的画面 |
| `validation/vN.json` | 动作和视线格数、最小边距、文件 SHA-256 |

行列从 0 开始。中性视线位于第 0 行第 6 列，内容与待机首帧相同。

- V2 本地包保持原有 73 格，分发包另含中性视线。
- V3 本地包和分发包相同，包含 60 格动作、16 格视线和 1 格中性视线。其余 59 格透明。

## 修改动画

V2 和 V3 共用一套配色。身体用陶土橙 `#D97757`，眼睛用深色 `#141413`，耳机和音符用蓝色，睡眠符号、键盘和烟尘用蓝灰色。星光和沙漏里的沙子共用金黄 `#F5B946`，错误提示和未读圆点共用红色 `#EE5047`。修改装饰后，可以把单帧缩到 80 像素宽，在浅色和深色背景上检查眼睛、文字和小图标是否清晰。

1. 编辑 [svg/v2/](svg/v2/) 或 [svg/v3/](svg/v3/) 下的 SVG。两套源文件独立，构建时只读当前版本的素材。
2. 在 [config/v2.json](config/v2.json) 或 [config/v3.json](config/v3.json) 核对行序。配置数组顺序就是图集行号。动作从 `00.svg` 开始编号，`durations_ms` 的长度决定帧数。镜像行通过 `mirror_of` 复用本版本原方向的帧序和时长。
3. 视线行使用角度文件名。从正上方开始顺时针每隔 22.5° 一帧，`offsets` 是对应的像素偏移。预览时长由仓库配置控制，实际播放由 Codex 客户端控制。
4. 运行 `npm run preview` 检查动作。确认后运行 `npm run sync` 和 `npm test`。更新文档动图时，将相应 GIF 从 `build/vN/previews/` 复制到 `previews/vN/`，以及将 `build/v2-v3.gif` 复制到 `previews/`。

## 新增图集版本

例如未来 Codex 公布 V4 规格后，按以下步骤添加版本。

1. 根据新规格创建 `config/v4.json`，定义格子尺寸、列数、中性视线位置和每行内容。
2. 在 `svg/v4/` 放置完整独立的源文件。在 `package/v4/pet.json` 设置独立 ID、显示名和 `spriteVersionNumber`。
3. 运行 `npm run build -- v4`。构建器自动按版本选择素材和输出目录，无需先添加 npm 别名。若新版引入新的布局规则，再扩展布局解析和校验。
4. 在 `test/atlas.test.cjs` 中补充新版的格式约束，生成并核对预览和分发产物。

## 来源与授权

本项目是 [koinzhang/clawd-codex-pet](https://github.com/koinzhang/clawd-codex-pet)，基于 [godxxy1229/clawd-codex-pet](https://github.com/godxxy1229/clawd-codex-pet) 的 SVG 动画制作。Clawd 角色版权归 [Anthropic](https://www.anthropic.com) 所有。这是非官方作品，使用前请阅读[原作权利声明](ARTWORK-NOTICE.txt)。
