# 简阅 · OrbitV 专属版

这是完整的 BlueOS 手表小说阅读器。手机端的数据管理、小说解析和传输由 OrbitV 的小说管理组件提供，用户不需要再安装单独的小说手机 App。

## 使用方式

1. 在手机安装并打开 OrbitV，保持手机与手表连接。
2. 在 OrbitV 中安装并保持“小说管理扩展程序”页面打开。
3. 在扩展程序页面选择 TXT 小说；解析完成后，书籍会出现在手机端书单中。
4. 在手表打开简阅，进入“传书”，选择小说下载。
5. 下载中断时再次点击“继续”，会从已保存的章节接着传输。

当前可直接导入 OrbitV 的小说扩展程序包位于：

`/Users/yyh/IdeaProjects/vivo_watch_flutter/examples/novel_companion_vue/release/com.yyh.vbook-2.0.10.ovpkg`

## OrbitV 对接

- 手表端从 BlueOS 应用信息自动读取包名，当前为 `com.yyh.vbook`；手机端 `orbitv.json.appId` 使用相同值。
- 统一入口为 `http://127.0.0.1:23101/bridge/v1/apps/com.yyh.vbook`。
- `src/utils/orbitv.js` 负责地址拼接、参数编码、15 秒超时、冷启动重试和错误分类。
- 书单与目录通过 `fetch` 获取，章节批次通过系统 `request.download` 直接写入手表沙箱，避免大文本长期占用 JS 内存。
- 下载水位保存在 BlueOS storage 中；章节、目录页和阅读进度继续沿用原来的 `internal://files/` 结构，因此升级后不会丢失已有书架数据。

小说组件提供的主要接口：

- `GET /api/novel/list`：手机端书单
- `GET /api/novel/catalog/page`：分页目录
- `GET /api/novel/chapters?dl=1`：批量章节下载
- `GET /api/novel/fullbook`：原始小说文件，支持 Range

## 开发与构建

使用 BlueOS Studio 打开本目录，选择方表或圆表进行预览和打包。`src/manifest.json` 已声明网络请求、系统下载、本地文件、storage 和屏幕常亮等所需能力。

本次已经生成的正式包：

- 方表：`dist/watch-square/release/com.yyh.vbook.release.2.0.0.rpk`
- 圆表：`dist/watch-round/release/com.yyh.vbook.release.2.0.0.rpk`

签名目录含私钥文件，不要在日志、截图或公开仓库中泄露其内容。
