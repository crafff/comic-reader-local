# 漫画阅读器

一个高性能的本地漫画阅读器，后端使用 Go，前端使用 React，通过浏览器访问。支持 Windows / Linux / macOS，后续可部署至云端或 NAS。

## 功能特性

- **📚 漫画库管理**：自动扫描本地文件夹，封面预览，搜索过滤
- **📖 双阅读模式**：竖向滚动（条漫）/ 单页翻页，键盘方向键翻页
- **💾 阅读进度**：自动记录每部漫画读到哪章哪页，下次继续
- **⭐ 收藏夹**：标记常读漫画
- **📂 图形化文件夹选择**：无需手动输入路径，点击浏览磁盘目录
- **⚙️ 首次运行向导**：启动后自动引导配置漫画目录
- **📦 单文件部署**：前端编译内嵌进 exe，双击即用，无需安装

## 漫画目录结构

程序读取如下结构的目录：

```
漫画根目录/
  海贼王/               ← 一部漫画（文件夹名即标题）
    第001话/            ← 一个章节
      001.jpg
      002.jpg
      003.jpg
    第002话/
      001.jpg
  鬼灭之刃/
    第001话/
      ...
```

支持的图片格式：`.jpg` `.jpeg` `.png` `.webp` `.gif` `.avif`

## 文件结构

```
comic-reader/
├── main.go                      # 程序入口，解析参数、初始化、启动服务器
├── frontend_prod.go             # 生产模式：将 web/dist 嵌入 exe（//go:build !dev）
├── frontend_dev.go              # 开发模式：不嵌入前端（//go:build dev）
├── go.mod / go.sum              # Go 模块依赖
├── Makefile                     # 构建脚本（Linux/Mac）
├── build.bat                    # 构建脚本（Windows）
│
├── api/
│   └── handler.go               # 全部 HTTP 路由与处理器（REST API）
│
├── internal/
│   ├── config/
│   │   └── config.go            # 配置读写，持久化至 config.json
│   ├── db/
│   │   └── db.go                # SQLite 操作：阅读进度、收藏夹
│   └── library/
│       └── library.go           # 漫画库扫描、自然排序、图片路径安全校验
│
└── web/                         # React 前端（Vite + TypeScript + Tailwind CSS）
    ├── index.html               # HTML 入口
    ├── vite.config.ts           # Vite 配置，开发时代理 /api 到 :8080
    ├── tsconfig*.json           # TypeScript 配置
    ├── package.json             # 前端依赖
    └── src/
        ├── main.tsx             # React 挂载入口
        ├── App.tsx              # 路由配置，首次运行检测
        ├── types.ts             # 共享类型定义（Comic、Chapter、Page、Progress）
        ├── index.css            # 全局样式（Tailwind）
        ├── api/
        │   └── client.ts        # 封装所有后端 API 调用
        ├── components/
        │   └── FolderPicker.tsx # 图形化文件夹选择弹窗
        └── pages/
            ├── Library.tsx      # 首页：漫画库网格、搜索、收藏
            ├── ChapterList.tsx  # 章节列表页
            ├── Reader.tsx       # 阅读器（滚动/翻页模式，自动保存进度）
            └── Settings.tsx     # 设置页 / 首次运行向导
```

## 环境要求

- [Go](https://go.dev/dl/) 1.22+
- [Node.js](https://nodejs.org/) 18+（仅构建时需要）

## 构建与运行

### 方式一：一键构建（Windows）

```bat
build.bat
```

生成 `comic-reader.exe`，双击运行，浏览器打开 `http://localhost:8080`。

### 方式二：手动构建

```bash
# 1. 构建前端
cd web
npm install
npm run build
cd ..

# 2. 编译 exe
go build -ldflags="-s -w" -o comic-reader.exe .
```

### 方式三：开发模式（热更新）

同时开两个终端：

```bash
# 终端 1 — Go 后端
go run -tags dev . -library "D:\你的漫画目录"

# 终端 2 — 前端 dev server
cd web
npm run dev
```

打开 `http://localhost:5173`（前端端口），API 请求自动代理到 `:8080`。

## 使用说明

1. 运行 `comic-reader.exe`，浏览器访问 `http://localhost:8080`
2. 首次运行会显示向导页，点击 **📂 浏览** 选择漫画根目录，点击 **开始使用**
3. 扫描完成后进入漫画库，点击封面开始阅读
4. 右上角 **⚙** 可随时更换漫画目录
5. 漫画目录或端口也可通过命令行参数指定（优先级高于界面配置）：

```bash
comic-reader.exe -library "D:\漫画" -port 9090
```

## API 一览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/comics` | 漫画列表 |
| GET | `/api/comics/:id` | 漫画详情+章节列表 |
| GET | `/api/comics/:id/chapters/:index` | 章节图片列表 |
| GET | `/api/comics/:id/cover` | 封面图片 |
| GET | `/api/image?comic=&chapter=&file=` | 图片代理（含路径安全校验） |
| POST | `/api/scan` | 重新扫描漫画库 |
| GET/POST | `/api/progress/:id` | 读取/保存阅读进度 |
| GET | `/api/recent` | 最近阅读记录 |
| GET/PUT/DELETE | `/api/favorites/:id` | 收藏管理 |
| GET/POST | `/api/config` | 读取/保存配置 |
| GET | `/api/browse?path=` | 目录浏览（用于文件夹选择器） |

## 运行时文件

程序运行后会在 exe 同目录生成：

| 文件 | 说明 |
|------|------|
| `config.json` | 漫画目录、端口等配置 |
| `comic-reader.db` | SQLite 数据库（进度、收藏） |

这两个文件包含个人数据，已加入 `.gitignore`。

## 技术栈

| 层 | 技术 |
|----|------|
| 后端 | Go 1.22 + Gin |
| 数据库 | SQLite（modernc 纯 Go 驱动，无 CGo） |
| 前端 | React 18 + TypeScript + Vite |
| 样式 | Tailwind CSS v4 |
| 路由 | React Router v6 |
