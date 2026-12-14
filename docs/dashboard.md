# 无人机智能勘查大屏

## 运行

本地开发使用 Node.js 22.12 或更新版本。在仓库根目录执行 `npm ci`，再运行 `npm run dev`，浏览器打开终端显示的地址。

现场部署前执行 `npm run build`。将生成的 `dist/` 和根目录的 `serve.mjs` 一起复制到装有 Node.js 的演示电脑。进入该目录执行 `node serve.mjs`，在本机 Chrome 打开 http://127.0.0.1:5186/ 。无需联网安装依赖。服务只监听本机，按 Ctrl+C 停止。请通过本地服务打开，直接双击 HTML 无法可靠加载视频和脚本。

## 演示和联调

- 默认静音循环播放 LAB.mp4。视频内已带检测框，侧栏按整数秒展示人工摘录的可见标签，部分遮挡的标签可能遗漏。点击柱图或关键帧可跳转。显示帧率取自浏览器呈现的视频帧。
- 「切换视频源」支持本地文件、MediaMTX WebRTC 播放页和 WHEP 地址。例如在同机运行 MediaMTX 时，可填写 `http://127.0.0.1:8889/live/dji`。异机部署时换成流媒体主机的局域网地址。浏览器不能直接播放 README 中的 RTSP 地址。
- 如果只有带框流，将它填入主视频流。有两路时，可再配置独立 AI 检测流。地址仅在当前页面会话中保留。亦可在构建前用 `.env.local` 中的 VITE_RAW_STREAM、VITE_AI_STREAM 预填非敏感地址，勿填凭据。现场需验证浏览器可访问播放页、WHEP 跨域与 ICE 网络连通性。
- 直播中断后显示重连状态，不切换录像。直播和自选视频均不套用 LAB 的统计。待获得结构化样例后再适配目标明细和跟踪 ID。
- 「抓拍」保存当前视频帧到当前浏览器站点的 IndexedDB，可在图库预览、下载或删除。清理站点数据前请下载需要保留的抓拍。画面放大后按 Esc 还原，右上角可进入浏览器全屏。
- 现场检查建议依次验证主画面、切流、抓拍下载、断流恢复及投屏分辨率。

WebRTC 使用 [MediaMTX v1.22.1 的官方播放器脚本](https://github.com/bluenviron/mediamtx/blob/v1.22.1/internal/servers/webrtc/reader.js)，原始授权见 public/MediaMTX-LICENSE.txt。
