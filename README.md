# ViMo · 本地视频保存工具

ViMo在微信视频号和小红书的原生操作栏加入下载入口，也可在网页后台粘贴小红书视频网址下载。由本地服务保存视频，在同一个后台查看浏览记录、下载进度和文件。官网与安装包也由本机服务提供。

- 公开官网：<https://shanewei520.github.io/video-saver/>
- 桌面与插件下载：<https://github.com/shanewei520/video-saver/releases/tag/v1.1.1>
- 本机官网：<http://127.0.0.1:19865/>
- 后台：<http://127.0.0.1:19865/dashboard>
- 视频号：Mac / Windows 微信客户端，受限本地代理注入；Windows 真实微信接入待实机验证。
- 小红书：Chrome / Edge 的 Manifest V3 扩展，无需额外代理或证书。

官网品牌为「ViMo」；当前 v1.1.1 桌面安装包及浏览器插件仍使用「视频下载助手」名称，安装教程保留与实际安装包一致的称呼。

## 安装与运行（v1.1.1 桌面内测版）

工具无需注册或登录账号。视频号沿用电脑微信的登录状态；小红书仅在平台要求时登录自己的账号。

两个平台共用一个桌面应用，自带 Electron / Node.js 运行环境。使用者无需安装 Node.js、Homebrew 或运行终端命令。

- **Mac（macOS 13+）**：官网自动识别芯片，点击大按钮下载，打开 DMG，将「视频下载助手」拖入「应用程序」再打开。
- **Windows（Windows 10 / 11 x64）**：打开 EXE，按安装向导选择目录。支持当前用户安装、桌面与开始菜单快捷方式、系统卸载入口。Windows ARM 尚未实机验证，官网不承诺 ARM 兼容。
- **视频号**：在后台「工具与连接」点击「启用视频号下载」，确认只针对三个视频号域名的本机证书与自动代理。退出 Clash / VPN 的系统代理模式后再设置，工具不会覆盖其他代理。
- **小红书**：无需设置视频号证书或分流。下载插件 ZIP，完整解压，在 Chrome / Edge 扩展管理页开启开发者模式，加载直接包含 manifest.json 的文件夹，再在同一浏览器打开本地后台，插件会自动连接，无需复制连接码。浏览器商店安装尚未提供。
- **保持运行**：关闭网页不影响队列。菜单栏 / 系统托盘中的应用保持运行；退出时选择「退出并恢复网络」。Mac 菜单与 Windows 托盘均可重新打开后台。

官网两个产品的大按钮直接下载当前系统和芯片适用的安装包。鼠标悬停时在下方展开 Mac / Windows；Mac 整行直接下载，旁边的箭头展开 Intel / Apple 芯片子菜单，并标记当前芯片。使用浏览器 Client Hints、Mac GPU 识别芯片；无法识别时自动下载同时支持两种芯片的通用版，不要求使用者判断。支持键盘向下键、向右键、Escape、外部点击和手机的「其他系统与版本」。两个入口下载同一个完整应用，小红书另有插件 ZIP 下载。安装教程仍在 `/#install-xiaohongshu`。

下载目录为 `~/Downloads/视频号` 与 `~/Desktop/小红书视频`。后台可打开文件夹，或在 Finder / Windows 资源管理器中定位文件。本机记录、配对和证书存于 macOS 的 `~/Library/Application Support/VideoSaver` 或 Windows 的 `%APPDATA%/VideoSaver`，更新程序保留记录，不放在安装目录中。源码模式仍使用项目的 `.local/`。

**分发状态**：安装包自带运行环境；当前仅使用 Mac ad-hoc 签名，未做 Developer ID 签名、公证或 Windows Authenticode 签名。收到系统来源提示时需按正常系统流程确认。没有正式签名身份，不能保证陌生电脑上的无提示安装体验。Windows 接入仍需实机验收；自动化与宿主模拟结果不等同于 Windows 微信真实下载验证。

后台「管理设置」中提供「恢复网络设置」与「移除本机证书」。Windows 卸载程序先执行受保护的网络恢复与本工具证书移除，失败时中止卸载；升级保留证书、配对和记录。Mac 删除应用前先在后台移除证书并退出。网络恢复遇到其他软件修改时保留备份、不覆盖它，方便重新检查。

## 小红书网址下载

在后台「有网址，直接收好」中粘贴完整的 `https://www.xiaohongshu.com/explore/…`（或 `discovery/item/…`、`red_video/…`）视频详情页网址，保留分享网址自带的 `xsec_token`，点击「下载视频」。暂不支持 xhslink 短链或从整段分享文案提取网址。

公开页面会直接解析；小红书要求登录时，已配对的插件会在当前浏览器打开一个临时后台标签页，使用浏览器现有登录态读取该条笔记。无需导出 Cookie。成功识别后自动关闭临时标签，下载交由本地服务继续执行。保持后台在安装插件的 Chrome / Edge 中打开；Codex 内置浏览器不能运行 Chrome 插件。需要登录时请在 Chrome 完成登录，然后重试。

网页会区分解析中、等待配对、等待浏览器识别、下载中、已完成和失败。链接任务三分钟超时；不保存完整分享网址或媒体地址。任务结果必须来自领取该任务的插件，并与提交的笔记标识一致。

下载由本地服务执行，切换或关闭视频页面后仍会继续。服务需要保持运行。同视频同画质的在途或已完成任务会复用，文件移动或删除后可以再次下载。浏览记录与下载历史重启后保留，媒体地址失效时需回原平台重新播放。

停止桌面应用时，使用菜单栏 / 系统托盘的「退出并恢复网络」。源码模式仍可使用停止与移除证书脚本。恢复失败时保留备份，不删除数据目录。

## 数据与系统范围

- 服务只监听 127.0.0.1:19865 与 19866，没有云端解析或遥测。
- 小红书插件运行于 www.xiaohongshu.com 与本机后台页面，通过本机一次性配对访问后台。只使用 storage 权限与本地后台主机权限；不读取 Cookie、账号密码或其他网站。会为用户提交的笔记打开临时标签页，并在识别成功后关闭该临时标签，不关闭用户原有的页面。
- 视频号 PAC 只代理 `channels.weixin.qq.com`、`liteapp.weixin.qq.com`、`res.wx.qq.com`。代理拒绝其他 CONNECT 主机。根证书带 critical nameConstraints，限制为三个 DNS 子树，代理再限制为精确主机名。
- 仅在指定视频号页面移除阻碍注入的 CSP，不修改微信程序、聊天数据库或上游 HTTPS 验证。
- 下载仅接受对应平台的腾讯或 xhscdn HTTPS CDN，检查公网 DNS、重定向与 MP4 前缀。
- 标题、作者、时间、文件名和任务状态保存在本机。媒体地址、视频号解码参数仅在内存中使用，不写入历史或浏览库。
- `.local/` 含本机私钥、配对凭据、会话和网络备份，不可分享。打包采用文件白名单，不包含该目录或下载视频。
- 后台可断开全部小红书插件配对。连接令牌只存于扩展存储，不发送给小红书页面。

检测到 Clash / VPN 的系统代理时不会自动覆盖或合并。恢复代理时若其他程序已修改设置，会保留备份并停止覆盖。视频号接入仍取决于微信是否走系统代理与是否使用旧 LiteApp 缓存。

## 当前支持范围

支持页面可取得媒体信息的点播 MP4，不支持图文、直播、HLS、批量主页抓取或绕过内容访问权限。画质以平台实际提供为准，不保证取得作者上传前的原始文件。视频号支持常见 ISAAC64 加密视频的本地解码。

小红书按钮仅针对当前打开的笔记详情页，不抓取推荐列表。平台改版、链接过期或播放器实现变化可能需要适配；识别不到时不猜测下载目标。

## 开发、检查与分发

```sh
npm ci
npm start
npm run check
npm test
npm run package       # 浏览器插件 ZIP
npm run package:mac   # Apple / Intel DMG
npm run package:windows # Windows x64 NSIS EXE
```

`dist/xiaohongshu-extension-1.1.1.zip` 为跨平台浏览器扩展包。`dist/installers/` 提供 v1.1.1 的 Mac arm64 / x64 DMG 和 Windows x64 EXE；官网使用 `/downloads/mac-arm64`、`/downloads/mac-x64`、`/downloads/windows-x64` 与 `/downloads/xiaohongshu-extension.zip`。仅扩展 ZIP 被内嵌到桌面应用，完整安装包由构建目录 / 公网静态站分发，应用内不重复嵌套整套安装包。下载端点不动态触发构建。

CI 在 `.github/workflows/desktop.yml`：Mac / Windows 原生构建、语法检查、自动测试与产物上传。可以手动触发，或推送 v* 标签；安装包通过 GitHub Release 分发，官网由 GitHub Pages 提供。

测试覆盖微信回归、解码、受限代理、配对身份验证、跨站拒绝、当前笔记提取、平台 CDN 隔离、画质、真实文件写入、去重和持久化，以及网址校验、页面状态安全解析、登录回退、任务身份绑定和临时标签生命周期。自动测试的媒体为本地样本；实际小红书浏览器安装与下载需另行验收。

主要文件：`src/server.mjs`（统一后台）、`public/index.html`（官网）、`public/dashboard.*`（管理界面）、`public/bridge.js`（微信原生入口）、`extension/xiaohongshu/`（浏览器扩展）、`src/extension-gateway.mjs`（配对）、`scripts/package.mjs`（安装包）。

公网仅部署静态官网；管理 API 与本机数据继续留在各使用者的电脑。

## 来源与许可

界面、品牌标志和扩展为本次编写，结构参考用户指定的 SuperWork 经典版，配色参考 QQ 浏览器 Mac 官网的蓝白体系，没有复制其代码或素材。ISAAC64 兼容实现带 MIT + Commons Clause 限制，见 `THIRD_PARTY_NOTICES.md` 与 `LICENSE.isaac64`；不能将该受限实现作为商业软件销售。


## 可审阅的跨平台发布目录

最终安装包固定在 `dist/releases/1.1.1/installers/`，插件与 SHA-256 清单在其上级目录，避免共享构建目录被其他任务重打包时影响已验证发布。`website/index.html` 为 GitHub Pages 的单文件官网；仅包含公开页面、品牌图片和安装包链接，不包含本地管理 API、配对、证书或下载记录。

Mac 通用版是真实的 x86_64 + arm64 Mach-O 双架构应用，用于浏览器无法判定芯片时直接下载。Mac 的三个包通过签名与镜像校验；Windows 为 x64 NSIS 安装包，仍待 Windows 实机业务验收。正式签名 / 公证尚未完成，因此按内测版分发。

`scripts/export-github.mjs` 生成 GitHub 专用单文件官网。`scripts/verify-release.mjs` 应在清理构建暂存前运行；最终文件可按 `release-manifest.json` 的字节数和 SHA-256 独立校验。


## 官网与发布产物

`public/index.html`、`public/style.css` 与 `public/app.js` 为官网源码。运行 `node scripts/export-github.mjs shanewei520/video-saver`，将生成的 `.local/github-site/index.html` 复制到仓库根目录的 `index.html`；根页面自带样式、脚本和品牌资源，下载链接指向对应版本的 GitHub Release，后台入口指向访问者自己的本机服务。

GitHub Pages 使用 `main` 分支的根目录。安装包构建后运行 `npm run verify:release` 核对内嵌源码与 SHA-256；Release 包含 Apple / Intel / 通用版 Mac 安装包、Windows x64 安装包、浏览器插件与校验清单。本机证书、配对、下载记录、调试截图与依赖目录不进入 Git 仓库或分发包。
