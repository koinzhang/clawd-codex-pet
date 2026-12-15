# Codex 宠物图集

这里按角色和版本管理 SVG 和 PNG 动作帧，使用同一套脚本构建、校验和预览宠物。目前收录 Clawd V2、Clawd V3 和 Cloudling V2。

**[交互式预览器](previews/index.html)** · 下载 HTML 或在本地双击打开。图集已内嵌，可离线使用。

| 版本 | 显示名 | 移动方向 | 每个动作 | 图集 | 预览 |
| --- | --- | ---: | ---: | --- | --- |
| V2 稳定版 | Clawd V2 | 左右 | 4～8 帧 | 1536 × 2288 | [动作](previews/clawd/v2/all-states.gif) · [完整图集](previews/clawd/v2/spritesheet.png) |
| V3 实验版 | Clawd V3 | 八方向 | 4 帧 | 1536 × 3536 | [动作](previews/clawd/v3/all-states.gif) · [完整图集](previews/clawd/v3/spritesheet.png) |
| V2 | Cloudling（云宝） | 左右 | 4～8 帧 | 1536 × 2288 | [动作](previews/cloudling/v2/all-states.gif) · [完整图集](previews/cloudling/v2/spritesheet.png) |

Cloudling 会眨眼、转动身体显示代码符号，还会用放大镜检查代码。查看[视线循环](previews/cloudling/v2/look-loop.gif)和[动作来源与采帧方法](pets/cloudling/README.md)。

Clawd 两个版本每格都是 192 × 208 像素，都支持 [16 个视线方向](previews/clawd/v3/look-loop.gif)。Clawd 看向光标时，头顶的三点对话气泡会随视线轻移，气泡尾巴始终指向 Clawd。V3 新增的六行分别用于向上、向下、右上、左上、右下和左下跑动。

Clawd 戴着耳机陪你写代码。鼠标悬停时，它会跳起来送你一颗粉色爱心。有未读结果时，它就换上绿色邮差帽，从邮包里掏出一封信。

| V2 与 V3 同步播放 | V3 八方向移动 |
| :---: | :---: |
| ![打字、送信、跳跃、等待和失败的双版本对比](previews/clawd/v2-v3.gif) | ![八种跑动姿势按移动方向排列](previews/clawd/v3/directions.gif) |

## 实时预览

预览器会列出已收录的角色。选中角色后，默认并排播放它的所有版本，也可以单独查看一个版本。只有一个版本时自动隐藏版本切换。两侧共用播放时钟，各自按配置中的帧时长播放。点击时间轴上的任意帧，两侧会暂停在同一时刻。

- 选择「跑动」，移动指针或点选方向。V3 支持八方向，V2 只左右跑动，面板会标出实际朝向。
- 选择「视线」，移动指针或点选角度，检查 16 个方向的视线。点击「播放」可自动轮播。
- 切换深浅背景、80 px 宽度或播放倍速，检查细节和节奏。

修改动画时，在仓库根目录运行 `npm ci` 和 `npm run dev`，打开终端打印的地址。默认使用 [本地端口 4173](http://127.0.0.1:4173/)，占用时自动选择空闲端口。保存 SVG、PNG、版本配置或 `viewer/` 下的源码后，页面自动刷新，保留当前角色、版本、动作和播放位置。预览在内存中构建，不会改写分发文件。按 Ctrl+C 停止服务。

## 构建和安装

在仓库根目录使用 Node.js 20.9 或更高版本和 npm 构建。

```sh
npm ci
npm run build
npm test
```

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 发现 `pets/<角色>/config/vN.json`，构建并校验全部角色的所有版本 |
| `npm run build -- clawd` | 构建 Clawd 的所有版本 |
| `npm run build -- clawd v2` | 只构建 Clawd V2 |
| `npm run dev` | 启动全部角色的实时预览，端口可用环境变量 `PORT` 修改 |
| `npm run preview -- clawd` | 构建所选角色，生成 `build/index.html` 和动作 GIF。同一角色同时选中 V2、V3 时生成对比 GIF |
| `npm run sync -- clawd v3` | 更新所选版本的分发 WebP、预览 PNG 和校验报告，再用全部分发包刷新 [离线预览器](previews/index.html) |
| `npm test` | 重建图集，核对已跟踪的产物，检查多角色隔离、行序、视线、边界和镜像 |

`build`、`preview` 和 `sync` 支持相同的位置参数。省略参数时处理全部角色。旧命令 `npm run build:v2`、`npm run build:v3` 和只传版本号的写法（如 `npm run sync -- v3`）仍指向 Clawd。

### 并行安装

各角色和版本使用不同目录和 ID。首次在 macOS 或 Linux 本地安装时，在已构建的仓库根目录执行以下命令。已有目录会保留。

```sh
pets_dir="${CODEX_HOME:-$HOME/.codex}/pets"
mkdir -p "$pets_dir" &&
for src in build/clawd/v2/codex build/clawd/v3/codex build/cloudling/v2/codex; do
  id=$(node -p "require('./$src/pet.json').id") || break
  if [ -e "$pets_dir/$id" ]; then
    echo "Skipping existing $id"
    continue
  fi
  mkdir "$pets_dir/$id" && cp "$src/pet.json" "$src/spritesheet.webp" "$pets_dir/$id/" || break
done
```

在 Codex 宠物设置中选择 Clawd V2（`clawd--koinzhang`）、Clawd V3（`clawd-v3--koinzhang`）或 Cloudling（`cloudling--koinzhang`）。本地文件不会自动更新已迁移到账号的宠物。

### 产物和路径迁移

原来的 `svg/`、`config/`、`package/`、`validation/` 和权利声明已移入 [pets/clawd/](pets/clawd/)。旧的 `build/v2/`、`build/v3/` 不再更新。本地安装脚本和外部引用请使用下表中的新路径。

| 路径 | 内容 |
| --- | --- |
| `pets/<角色>/profile.json` | 角色名称、预览渲染方式和动作文案 |
| `pets/<角色>/config/vN.json`、`pets/<角色>/<格式>/vN/` | 每个版本的图集配置和静态帧，格式为 svg 或 png |
| `pets/<角色>/package/vN/` | 源清单和分发 WebP。清单的 `repository` 记录源码地址 |
| `pets/<角色>/validation/vN.json` | 动作和视线格数、最小边距、文件 SHA-256 |
| `build/<角色>/vN/codex/` | 本地安装用的清单和无损 WebP |
| `build/<角色>/vN/` | 分发清单和 WebP、本地图集 PNG、校验报告和预览动图 |
| `previews/<角色>/vN/` | 完整 PNG 和动图。Clawd V2 历史对比图保留当时的画面 |

以下说明适用于 Clawd。行列从 0 开始。中性视线位于第 0 行第 6 列，内容与待机首帧相同。

- V2 本地包保持原有 73 格，分发包另含中性视线。
- V3 本地包和分发包相同，包含 60 格动作、16 格视线和 1 格中性视线。其余 59 格透明。

## 修改 Clawd 动画

V2 和 V3 共用一套配色。身体用陶土橙 `#D97757`，眼睛用深色 `#141413`，耳机和音符用蓝色，睡眠符号、键盘和烟尘用蓝灰色。星光和沙漏里的沙子共用金黄 `#F5B946`，错误提示和未读圆点共用红色 `#EE5047`。修改装饰后，可以把单帧缩到 80 像素宽，在浅色和深色背景上检查眼睛、文字和小图标是否清晰。

1. 编辑 [svg/v2/](pets/clawd/svg/v2/) 或 [svg/v3/](pets/clawd/svg/v3/) 下的 SVG。两套源文件独立，构建时只读当前版本的素材。
2. 在 [config/v2.json](pets/clawd/config/v2.json) 或 [config/v3.json](pets/clawd/config/v3.json) 核对行序。配置数组顺序就是图集行号。动作从 `00.svg` 开始编号，`durations_ms` 的长度决定帧数。镜像行通过 `mirror_of` 复用本版本原方向的帧序和时长。
3. 视线行使用角度文件名。从正上方开始顺时针每隔 22.5° 一帧，`offsets` 是对应的像素偏移。预览时长由仓库配置控制，实际播放由 Codex 客户端控制。
4. 运行 `npm run preview` 检查动作。确认后运行 `npm run sync` 和 `npm test`。更新文档动图时，将相应 GIF 从 `build/clawd/vN/previews/` 复制到 `previews/clawd/vN/`，以及将 `build/clawd/v2-v3.gif` 复制到 `previews/clawd/`。

## 新增角色或版本

1. 创建 `pets/<角色>/`，目录名使用小写英文字母开头，可包含数字和连字符。保留 `v2` 等版本号给命令行简写。将角色来源及授权说明放在角色目录内。
2. 写入 `profile.json`，最少需要 `{"name":"示例宠物"}`。像素画可启用 `pixelated`。需要专属动作名或说明时，参考 [Clawd 配置](pets/clawd/profile.json) 的 `actions`。
3. 参照 [V2 配置](pets/clawd/config/v2.json) 定义 `config/v2.json`，在 `svg/v2/<状态>/` 下提供对应的透明静态 SVG 帧。使用 PNG 时在配置中设置 `"frame_format": "png"` 并将帧放到 `png/v2/<状态>/`。含脚本的动画 SVG 需要先采帧，常规构建不会执行其中的 JavaScript。
4. 参照 [V2 清单](pets/clawd/package/v2/pet.json) 创建 `package/v2/pet.json`。每份清单的 `id` 必须在所有角色和版本中唯一，`spriteVersionNumber` 要与版本目录一致。
5. 运行 `npm run preview -- <角色> v2` 检查效果。确认后运行 `npm run sync -- <角色> v2` 和 `npm test`。同时新增多个角色时，首次同步用 `npm run sync`，确保离线预览器能读到所有分发包。

同一角色新增版本时，沿用原有 `profile.json`，增加对应版本的配置、素材和清单即可。若客户端引入新布局规则，还需更新布局校验和测试。

## 来源与授权

[本仓库](https://github.com/koinzhang/clawd-codex-pet) 中的 Clawd 基于 [godxxy1229/clawd-codex-pet](https://github.com/godxxy1229/clawd-codex-pet) 的 SVG 动画制作。Clawd 角色版权归 [Anthropic](https://www.anthropic.com) 所有。这是非官方作品，使用前请阅读[原作权利声明](pets/clawd/ARTWORK-NOTICE.txt)。

Cloudling 美术由鹿鹿（[@rullerzhou-afk](https://github.com/rullerzhou-afk)）创作，保留所有权利。详见 [Cloudling 权利声明](pets/cloudling/ARTWORK-NOTICE.txt)。
