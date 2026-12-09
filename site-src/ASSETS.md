# 2.0 页面截图清单

截图位用 `{{shot:名字}}` 写在 `site-src/templates/index.html` 里，规格在 `site-src/shots.json`，每种语言的 alt 文案在 `i18n/<lang>.json` 的 `shots` 下。

**换图方法：** 把原图存成 `next/img/shots/<名字>.webp`，重新跑一次 `python3 site-src/build.py`。构建需要 Pillow，可在 Python 环境里用 `python3 -m pip install Pillow` 安装。构建会在 `next/img/previews/` 生成不同宽度的压缩 WebP，页面会按实际显示尺寸和屏幕像素密度选图。点击截图打开预览时才加载原图。缺图时显示虚线占位框，其比例由 `shots.json` 设置。

| 名字 | 比例 | 放在哪 | 拍什么 |
|---|---|---|---|
| `flow-import` | 9:19.5 | 怎么用 | iPhone 竖屏 · 导入面板，能看到「照片」、文件、外接硬盘、NAS 几个来源 |
| `flow-timeline` | 9:19.5 | 怎么用 | iPhone 竖屏 · 编辑器，一段长视频的时间线上已经标好 3 个片段 |
| `flow-spherical` | 59:41 | 怎么用（第 3 格） | iPad 横屏 · 全景视频编辑器，展示调整视角和构图 |
| `flow-export` | 1536:869 | 怎么用（第 4 格） | Mac 横屏 · Trimly 编辑器中的 DJI D-Log LUT 菜单 |
| `photos-day` | 16:10 | 在「照片」里 | Mac 或 iPad 的「照片」· 拍摄当天的网格（8–12 张相邻照片），导出的片段夹在中间，旁边打开信息面板（地图、机型、镜头）。**最值得花功夫的一张** |
| `photos-project` | 12:13（接近正方形） | 怎么用（和三张 iPhone 图并排，占第 5 格，宽度是手机图的 2 倍） | Mac · 系统「照片」里的 Trimly 项目扩展（Projects），多选几段 Log 视频，选好 LUT 准备批量写回；也可以是抽帧 / Live Photo 的界面 |
| `find-workbench` | 16:10 | 本地智能 | Mac · 找片段窗口，一段 5–15 分钟、有人声 / 笑声 / 动物 / 画面文字的录像 |
| `log-compare` | 16:9 | Log | Log 原片和套 LUT 后的对比，最好每个品牌一组（Apple Log 2 / D-Log M / GP-Log / I-Log），2400 px 宽；之后可以做成拖动对比 |
| `spherical-editor` | 16:10 | 360° 全景 | Mac 或 iPad · 编辑器打开一个 .insv / .osv 原始文件，正在拖动视角 |
| `collab-share` | 4:3 | 多设备与协作 | Mac 或 iPad · 共享一个工作区（系统共享界面或参与者列表），能看出是一次旅行 |
| `photos-typical` | 16:10 | 在「照片」里（滑动卡片） | 对照组 · 系统相册「最近项目」，一段用别的 App 导出的片段孤零零排在「今天」，信息面板里没有地点和机型 |
| `photos-timezone` | 16:10 | 在「照片」里（滑动卡片） | 系统相册信息面板 · 一段在外地拍的片段，时间显示为当地时区（带时区标注） |
| `photos-clock` | 16:10 | 在「照片」里（滑动卡片） | Trimly · 修改原片拍摄时间的面板（相机时钟不准时校正一次），旁边是跟着变的片段 |
| `photos-info` | 16:10 | 在「照片」里（滑动卡片） | 系统相册信息面板特写 · GPS 地图、相机型号、镜头参数都在 |
| `log-cube` | 16:10 | Log（滑动卡片） | Trimly · LUT 列表，导入了自己的 .cube 文件，显示 iCloud 同步 |
| `log-clips` | 16:10 | Log（滑动卡片） | Trimly · 从 Log 原片剪出的片段导出预览，已经是调好色的样子 |
| `log-photos-edit` | 16:10 | Log（滑动卡片） | 系统相册编辑界面 · 从扩展里调用 Trimly 套 LUT（iPhone 或 Mac 均可） |
| `log-quicklook` | 16:10 | Log（滑动卡片） | Mac 访达 · 选中 `.cube` LUT 文件后按空格键，在 Quick Look 中直接预览 LUT 的画面效果 |
| `spherical-stabilize` | 16:10 | 360° 全景（滑动卡片） | Trimly · 360° 编辑器里打开防抖 / 地平线锁定的设置 |
| `spherical-grade` | 16:10 | 360° 全景（滑动卡片） | Trimly · 360° 片段套 LUT、HDR 导出设置，和普通视频一样 |
| `spherical-quicklook` | 16:10 | 360° 全景（滑动卡片） | Mac 访达 · 对 .insv / .osv 原始文件按空格快速查看，图标是正常缩略图 |
| `devices-duo` | 16:10 | 多设备（滑动卡片） | iPhone Duo · Trimly 编辑器的专属布局 |
| `devices-ipad` | 16:10 | 多设备（滑动卡片） | iPad 外接键盘和显示器 · Trimly 编辑器 |
| `devices-tv` | 16:9 | 多设备（滑动卡片） | Apple TV · Trimly 的 tvOS 界面 |

滑动卡片（gallery）里的截图按原图比例显示。

## 不需要新素材

- Hero：三张 `moment-*` 照片也会生成压缩版；`strip-01…18` 沿用已有的时间轴缩略图
- 「长视频」两条轨道、「Log」网格：沿用 strip 缩略图（Log 网格用 CSS 滤镜模拟灰平效果）
- 设备插画、快捷指令卡片、命令行、价格卡片：纯 HTML/CSS

## 可选

- 「长视频」的五个场景标签，每个配一段 3–4 秒循环短片
- 「Log」网格换成真实的成对 Log / 调色后缩略图

- LOG 照片窗口：预留 6 个图片素材位，待提供素材后替换 `wf-library-placeholder`。
