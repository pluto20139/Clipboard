# Clipboard Manager (剪贴板)

一个轻量级、跨平台的桌面剪贴板管理工具，基于 Electron + React 构建。

## 🚀 功能特性

- 📋 **自动监控**: 自动监听系统全局剪贴板变化
- 💾 **历史记录**: 保存最近30条剪贴板历史记录
- 🕐 **自动清理**: 超过24小时的记录自动删除
- 🖼️ **图片支持**: 支持文本和图片内容的保存与预览
- ⚡ **一键复制**: 点击历史记录项直接复制到剪贴板
- ⌨️ **快捷键**: Ctrl+Shift+V 快速切换窗口

## 🛠️ 技术栈

- **桌面框架**: Electron
- **前端框架**: React
- **构建工具**: Webpack
- **数据存储**: better-sqlite3（SQLite）
- **样式**: CSS

## 📦 安装与运行

### 前提条件

- Node.js >= 18
- npm >= 9

### 开发环境

```bash
# 进入项目目录
cd clipboard-app

# 安装依赖
npm install --legacy-peer-deps

# 开发模式运行
npm run dev
```

> **注意**: 由于使用了 `better-sqlite3` 原生模块，首次安装需要本地编译环境。
> macOS: 安装 Xcode Command Line Tools (`xcode-select --install`)
> Windows: 安装 Visual Studio Build Tools
> Linux: 安装 build-essential (`sudo apt install build-essential`)

### 生产构建

```bash
# 构建应用
npm run build

# 平台特定构建
npm run build:win   # Windows
npm run build:mac   # macOS
npm run build:linux # Linux
```

## 📁 项目结构

```
clipboard-app/
├── src/
│   ├── main/          # Electron 主进程
│   │   ├── index.js                  # 应用入口
│   │   ├── ClipboardApp.js           # 主应用类
│   │   ├── ClipboardWatcher.js       # 剪贴板监听模块
│   │   ├── ClipboardHistoryManager.js # 历史记录管理（SQLite）
│   │   └── SettingsManager.js        # 设置管理
│   ├── renderer/      # React 渲染进程
│   │   ├── App.js                    # 主界面
│   │   ├── App.css                   # 界面样式
│   │   └── components/
│   │       └── ClipboardHistory.js   # 历史记录列表组件
│   └── preload/       # 预加载脚本
│       └── index.js                  # 安全IPC桥接
├── public/            # 静态资源
├── tests/             # 测试文件
└── scripts/           # 辅助脚本
```

## 🎮 使用说明

### 快捷键
| 快捷键 | 功能 |
|--------|------|
| `Ctrl/Cmd + Shift + V` | 打开/切换剪贴板历史窗口 |
| `Ctrl/Cmd + Shift + C` | 清空剪贴板历史 |

### 基本操作
1. 复制内容到系统剪贴板（`Ctrl/Cmd + C`）
2. 应用自动捕获并保存到历史记录
3. 打开应用查看历史列表（按时间倒序）
4. 点击历史记录项（或点击复制按钮）复制到剪贴板
5. 点击清空按钮删除所有历史记录

## 📋 产品需求说明

本项目遵循以下产品需求：

| 需求项 | 要求 | 实现 |
|--------|------|------|
| 存储限制 | 最多保存30条记录 | ✅ |
| 保存期限 | 24小时自动清理 | ✅ |
| 支持类型 | 文本 + 图片 | ✅ |
| 界面风格 | 简洁列表式 | ✅ |

## 📄 许可证

本项目采用 MIT 许可证。
