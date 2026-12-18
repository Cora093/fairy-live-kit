# Fairy 主持终端（原生 OBS 输入源）

这是 **Fairy Live Kit** 的 Windows x64 原生 OBS 输入源。来源 ID 为 `fairy_host_terminal`，在 OBS Studio 30.1.2 下验证。底图与静态 `FairyEye` 随 DLL 资源加载，动态文字由 C++ 和 GDI+ 绘制，OBS 负责合成；运行时无需浏览器、Node.js 或网络服务。

## 在常规 OBS 中加载

1. 退出 OBS。将编译生成的 `dist/fairy-terminal` 文件夹放入 `C:\ProgramData\obs-studio\plugins\` 下，最终路径为 `C:\ProgramData\obs-studio\plugins\fairy-terminal\bin\64bit\fairy-terminal.dll`（不要重复套目录）。参见官方 [Windows 插件说明](https://obsproject.com/kb/plugins-guide)。
2. 启动常规 OBS，在 `1920×1080` 场景中添加「Fairy 主持终端」，置于游戏源上方。插件左上角为 `(0, 0)`，尺寸 `1920×1080`。
3. 将游戏源左上角放到 `(164, 176)`，调整为 `1280×720`（若为 1080p 则等比缩小到 2/3）。透明区范围为 `x ∈ [164, 1444)`、`y ∈ [176, 896)`。
4. 打开来源属性，选数据来源。演示可勾选循环，按开箱、撤离和结算三个阶段切换；默认待机。实际游戏区完全透明，插件不会自动遮挡 UID。
5. 卸载时退出 OBS 后只移除新增的 `fairy-terminal` 目录。

## 数据来源

| 模式 | 角标 | 行为 |
| --- | --- | --- |
| 待机 | 未接入 | 初始状态，业务值留空 |
| 模拟演示 | 模拟数据 | 固定原稿值，或勾选 18 秒循环 |
| 手动录入 | 手动录入 | 任务、状态、进度、收益、用时、排队、提示、安全箱、日志和弹幕均在属性里编辑 |
| 本地 JSON | 模拟文件或本地快照 | 约每秒读取一次完整快照。模拟标记决定角标，插件不核验数据真实性或时效性 |

将同目录 `example.json` 复制到本地固定磁盘，选择「本地 JSON 快照」并指定文件。文件为 UTF-8，最大 32 KiB；更新方宜先写临时文件再原子替换。示例保留 `simulated: true`，真实数据提供方将其设为 `false`。

| 字段 | 格式 |
| --- | --- |
| `simulated` | 必填，布尔值 |
| `done`、`total` | 必填，整数，`0 ≤ done ≤ total`，`1 ≤ total ≤ 999` |
| `task`、`status`、`gain`、`elapsed`、`ticket`、`help` | 可选文字。收益含单位，用时由提供方填写 |
| `queue` | 可选文字，逗号分隔。显示总人数及前三个号码 |
| `inventory` | 可选文字，每行一件，最多五件，建议每件三个汉字以内 |
| `message`、`log`、`chat` | 可选文字，用换行分隔。提示最多两行，日志取末三行，弹幕取末两行 |

## 品牌定制与可选实机底图

- 默认品牌文字来自 `brand.example.json`（`FAIRY` / `主持终端`）。如需自定义直播间品牌，复制为 `brand.local.json`（已忽略，不入库）修改后重跑 `.\build.ps1 -Bake`。
- 如需在离线演示道具格或预览图里叠放本机录像帧，可分别传入 `.\build.ps1 -Bake -DemoClip <视频路径>` 与 `.\preview.ps1 -ClipPath <视频路径>`；不传时自动降级为纯编号格与测试色条（`smptebars`）。

## 独立复现与验收

在具备 Node.js、Chrome、FFmpeg、PowerShell 7 和本机 OBS 30.1.2 的环境中进入 `obs-native/`，依次执行（无需视频制作仓库或任何外部工程）：

```powershell
.\prepare.ps1
.\build.ps1 -Bake -Test
.\preview.ps1
.\portable-test.ps1
.\portable-test.ps1 -Baseline
```

- `prepare.ps1` 在本地 `tools/` 与 `sdk/` 下载并校验 [OBS 30.1.2 官方头文件](https://github.com/obsproject/obs-studio/tree/30.1.2/libobs)、[LLVM-MinGW](https://github.com/mstorsjo/llvm-mingw/releases/tag/20261202) 与构建期 Playwright。
- `bake.cjs` 直接读取仓库内置 `../assets/fairy-eye.svg` 烘焙静态底图 `build/plate.png`，不依赖 React、Remotion 或任何视频仓库代码。
- 验证输出全部保存在本机 `evidence/` 目录（已忽略，不入库）：`verify.log`（libobs D3D11 10 次读回与透明度逐像素校验）、`preview.png`、`demo.png`、`host.txt` 与 `baseline.txt`。
