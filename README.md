# 电报搜索机器人导航

一个面向 Telegram 中文搜索机器人的杂志式导航站。收录 31 个入口，展示直接邀请、二级邀请、一级搜索、二级搜索、群内搜索和每月搜索被动收益；月活每天由 GitHub Actions 自动读取 `t.me` 公开页并写入历史。

- 站点地址：https://siweimidu.github.io/telegram-search-atlas/
- 源码仓库：https://github.com/siweimidu/telegram-search-atlas
- 数据更新：每天 08:15（北京时间）

## 设计

- 视觉：杂志式编辑设计，暖纸纹理、超大宋体标题、拍立得拼贴封面、数据小票、深色速读卡、图文数据图卡与侧栏批注
- 交互：Q弹回弹悬停、数据条生长、筛选与排序、卡片头像弹性放大、阅读进度
- 字体：自托管 Newsreader / Poppins / Noto Serif SC / Noto Sans SC 子集，避免外部字体请求
- 无障碍：键盘可达、`prefers-reduced-motion` 兼容、高对比正文

## 页面结构

- `index.html`：首页（拼贴封面、开篇、30 秒速读、月活图景、全部入口、数据方法）
- `assets/css/main.css`：全部样式
- `assets/js/app.js`：数据合并、封面快照、筛选、搜索、排序、图卡与阅读进度
- `assets/brand-mark.svg` / `assets/favicon.svg`：罗盘星 SVG 标志
- `assets/icons/`：31 个机器人图标
- `assets/fonts/`：字体子集
- `data/bots.json`：31 个入口的静态资料与推荐链接
- `data/bots.js`：首页首屏使用的同源数据快照
- `data/stats.json`：最新月活快照（每日更新）
- `data/history.json`：逐日月活历史（每日更新）
- `scripts/update_stats.py`：抓取并写入上列两个数据文件
- `.github/workflows/update-stats.yml`：每日定时任务

## 本地预览

```powershell
cd search-atlas
python -m http.server 8765
# 打开 http://127.0.0.1:8765/
```

必须通过 HTTP 打开，不要直接双击 `index.html`，否则浏览器会阻止读取 `data/stats.json` 与 `data/history.json`（首页仍会显示 `bots.js` 中的初始快照）。

## 每日更新

GitHub Actions 在每天 `08:15 Asia/Shanghai`（`15 0 * * *` UTC）执行：

```bash
python scripts/update_stats.py
```

脚本逐个访问 `https://t.me/<tg_username>`，解析页面中的 `monthly users`，与上一天比较并写入 `data/stats.json` 与 `data/history.json`，随后由 Action 提交当日快照。当入口页面不显示月活（Feimi、全球搜、达摩索引、搜罗）或请求失败时保留上一次的可用数字并标记状态，不会填入虚构数据。

也可以在 Actions 页面手动运行：

https://github.com/siweimidu/telegram-search-atlas/actions/workflows/update-stats.yml

## 月活口径

- 页面显示“约 XXX 万”，只展示近似月活；精确值与历史保留在 `data/stats.json` / `data/history.json`
- 未显示月活的 4 个入口固定为“未公开”，不参与月活排行
- 来源只使用 `t.me` 公开页面，不登录、不调用私有接口
- 月活相加不去重，仅作单独入口参考

## 部署

仓库通过 GitHub Pages 直接发布 `main` 分支根目录：

- `Settings → Pages → Build and deployment → Deploy from a branch → main / (root)`

## 目录详情

31 个入口、图标、推荐直达链接与费率摘要都在 `data/bots.json`。每日 Action 只改 `data/stats.json` 和 `data/history.json`，不会改动页面代码。
