# Cloudling · 云宝 V2

源素材来自 [clawd-on-desk 的 Cloudling 主题](https://github.com/rullerzhou-afk/clawd-on-desk/tree/398b7f2980b5591814ffb99410e7e1528eefc2be/themes/cloudling)。作者为鹿鹿。请先阅读[美术权利声明](ARTWORK-NOTICE.txt)。

[全部动作](../../previews/cloudling/v2/all-states.gif) · [视线循环](../../previews/cloudling/v2/look-loop.gif) · [图集](../../previews/cloudling/v2/spritesheet.png)

## 构建

仓库中的 [65 张透明 PNG](png/v2/) 加上 8 张镜像帧组成 V2 图集。日常构建只读取这些静态帧，在仓库根目录运行 `npm run build -- cloudling v2` 即可。本地安装目录为 `build/cloudling/v2/codex/`。其中的 WebP 保留 73 个有效帧，分发版另含中性视线格。

## 重新采帧

仅在更新素材或调整采样时需要。先安装 Google Chrome 和 npm 开发依赖。采帧会执行本地主题 SVG 中的 JavaScript，请使用可信的源仓库。参数为包含 `themes/cloudling/assets/` 的仓库根目录。

```sh
npm run capture:cloudling -- /path/to/clawd-on-desk
npm run preview -- cloudling v2
```

查看 `build/index.html`。确认后运行以下命令更新分发包、共享预览器和动图。

```sh
npm run sync -- cloudling v2
cp build/cloudling/v2/previews/*.gif previews/cloudling/v2/
npm test
```

[采帧脚本](capture.cjs) 按固定时钟推进动画，在指定时刻将 SVG 渲染为透明图像。采样时刻与[播放时长](config/v2.json) 分开设置。不同 Chrome 版本的栅格化结果可能有细微区别。

| 图集状态 | 来源文件（省略 cloudling- 前缀） | 处理 |
| --- | --- | --- |
| idle | idle.svg | 保留呼吸与眨眼 |
| running-right / running-left | mini-crabwalk.svg | 采集向右移动，逐帧镜像得到向左移动 |
| waving | mini-peek.svg | 用探头轻晃表示招呼 |
| jumping | attention.svg | 保留笑眼与彩虹光环，调整画面留白和起落高度 |
| failed | error.svg | 乌云和叉形眼睛 |
| waiting | notification.svg | 摇晃与提示光弧 |
| running | typing.svg | 转动身体，切换代码符号 |
| review | thinking.svg | 放大镜左右检查 |
| look9 / look10 | idle.svg | 调用主题的指针接口，从正上方顺时针每 22.5° 采一帧 |
