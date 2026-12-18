# Fairy Live Kit

独立可用的 Fairy 风格直播叠加层与 OBS 原生输入源框架。不依赖视频制作仓库、Remotion 或任何业务视频素材，克隆本仓即可单独运行、构建和验收。

## 目录结构

```text
assets/
  fairy-eye.svg          # 独立的静态 FairyEye 视觉资产（纯 SVG）
browser/                 # 方案一：透明浏览器源 + 零依赖本机 SSE 控制台
obs-native/              # 方案二：Windows x64 原生 OBS 输入源插件（C++20 / GDI+ / libobs）
```

## 快速开始

### 1. 透明浏览器源（`browser/`）

- 直接审看：双击 `browser/demo.html`（无需安装依赖或启动服务）。
- 本机手动控制（Node 24，零外部依赖）：
  ```bash
  node browser/server.mjs
  ```
  打开 `http://127.0.0.1:17846/control.html`，OBS 浏览器源指向 `http://127.0.0.1:17846/overlay.html`。
- 自动化校验：
  ```bash
  node browser/verify.mjs
  ```
  需本机可用 Chrome 与 Playwright（可通过 `PLAYWRIGHT_PATH` 指定包路径）。

### 2. Windows 原生 OBS 插件（`obs-native/`）

需 PowerShell 7、Node.js、FFmpeg、Chrome 与本机 OBS Studio 30.1.2：

```powershell
cd obs-native
.\prepare.ps1
.\build.ps1 -Bake -Test
.\preview.ps1
.\portable-test.ps1
```

可选自定义品牌文字：复制 `obs-native/brand.example.json` 为 `obs-native/brand.local.json`（已被 `.gitignore` 忽略），重新执行 `.\build.ps1 -Bake` 即可生效。详细说明见 [browser/README.md](browser/README.md) 与 [obs-native/README.md](obs-native/README.md)。
