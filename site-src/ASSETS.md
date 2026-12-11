# 2.0 页面截图清单

截图位用 `{{shot:名字}}` 写在 `site-src/templates/index.html` 里，规格在 `site-src/shots.json`，每种语言的 alt 文案在 `i18n/<lang>.json` 的 `shots` 下。

把原图存为 `next/img/shots/<名字>.webp`，然后运行 `python3 site-src/build.py`。构建需要 Pillow。可选的深色原图命名为 `<名字>-dark.webp`，同一张图的缩略预览与点击放大的原图都会跟随网页主题。构建会在 `next/img/previews/` 生成各个尺寸的压缩 WebP。截图点开之前只加载压缩预览。

「井井有条，绝不乱搞」使用 `next/img/shots/photos-day.webp`。拍摄 Mac 上 Apple「照片」的视频详情，打开信息面板，露出拍摄日期、地点和相机信息。图片加入后构建即可让它出现在现有对照说明旁边。

| 名字 | 比例 | 放在哪 | 拍什么 |
|---|---|---|---|
| `flow-import` | 横屏 | 怎么用 | Mac · 打开「添加文件」菜单，展示旅行素材库 |
| `flow-timeline` | 横屏 | 怎么用 | Mac · 运动相机素材，时间线上标出三个片段 |
| `flow-spherical` | 横屏 | 怎么用（第 3 格） | Mac · 在 Trimly 中打开 Insta360 全景原片 |
| `flow-export` | 横屏 | 怎么用（第 4 格） | Mac · Apple Log 2 转 Rec.709 的 LUT 菜单 |
| `photos-day` | 横屏 | 在「照片」里 | Mac · Apple「照片」的视频详情和信息面板 |
| `photos-project` | 横屏 | 怎么用（第 5 格） | Mac · 系统「照片」里的 Trimly 项目扩展，展示批量套 LUT 和导出 |
| `find-workbench` | 16:10 | 本地智能 | Mac · 找片段窗口，一段 5–15 分钟、有人声 / 笑声 / 动物 / 画面文字的录像 |
| `log-compare` | 16:9 | Log | Log 原片和套 LUT 后的对比，最好每个品牌一组（Apple Log 2 / D-Log M / GP-Log / I-Log），2400 px 宽；之后可以做成拖动对比 |
| `spherical-editor` | 局部 | 360° 全景 | Mac · 300° 视场角的城市环视画面 |
| `collab-share` | 4:3 | 多设备与协作 | Mac 或 iPad · 共享一个工作区（系统共享界面或参与者列表），能看出是一次旅行 |
| `photos-typical` | 16:10 | 在「照片」里（滑动卡片） | 对照组 · 系统相册「最近项目」，一段用别的 App 导出的片段孤零零排在「今天」，信息面板里没有地点和机型 |
| `photos-timezone` | 16:10 | 在「照片」里（滑动卡片） | 系统相册信息面板 · 一段在外地拍的片段，时间显示为当地时区（带时区标注） |
| `photos-clock` | 16:10 | 在「照片」里（滑动卡片） | Trimly · 修改原片拍摄时间的面板（相机时钟不准时校正一次），旁边是跟着变的片段 |
| `photos-info` | 16:10 | 在「照片」里（滑动卡片） | 系统相册信息面板特写 · GPS 地图、相机型号、镜头参数都在 |
| `log-cube` | 16:10 | Log（滑动卡片） | Trimly · LUT 列表，导入了自己的 .cube 文件，显示 iCloud 同步 |
| `log-clips` | 16:10 | Log（滑动卡片） | Trimly · 从 Log 原片剪出的片段导出预览，已经是调好色的样子 |
| `log-photos-edit` | 16:10 | Log（滑动卡片） | 系统相册编辑界面 · 从扩展里调用 Trimly 套 LUT（iPhone 或 Mac 均可） |
| `log-quicklook` | 16:10 | Log（滑动卡片） | Mac 访达 · 选中 `.cube` LUT 文件后按空格键，在 Quick Look 中直接预览 LUT 的画面效果 |
| `spherical-stabilize` | 局部 | 360° 全景（滑动卡片） | Trimly · 火山口取景，防抖和地平线锁定开关均已开启 |
| `spherical-grade` | 局部 | 360° 全景（滑动卡片） | Trimly · 整球输出菜单中的 7,680 × 3,840 分辨率 |
| `spherical-quicklook` | 16:9 | 360° 全景（滑动卡片） | Mac 访达 · 按空格快速查看 `.insv` 原片，调到最大视场角，保留底部播放控件，画面不含人脸 |
| `devices-duo` | 16:10 | 多设备（滑动卡片） | iPhone Duo · Trimly 编辑器的专属布局 |
| `devices-ipad` | 16:10 | 多设备（滑动卡片） | iPad 外接键盘和显示器 · Trimly 编辑器 |
| `devices-tv` | 16:9 | 多设备（滑动卡片） | Apple TV · Trimly 的 tvOS 界面 |

同一组滑动卡片的截图以相同高度呈现，宽度由原图比例决定。

## 不需要新素材

- Hero：三张 `moment-*` 照片也会生成压缩版；`strip-01…18` 沿用已有的时间轴缩略图
- LOG 图库网格由六组旅行素材帧组成，位于 `next/img/log/`。`flat` 是 Apple Log 2 原片，`graded` 是同一帧套用 Rec.709 还原 LUT 的效果。
- 设备插画、快捷指令卡片、命令行、价格卡片：纯 HTML/CSS

## 可选

- 「长视频」的五个场景标签，每个配一段 3–4 秒循环短片
