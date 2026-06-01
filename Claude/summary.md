# 飞书 CLI 安装与配置过程总结

**日期**: 2026-05-26

---

## 背景

尝试在 Mac 上安装并使用飞书官方 CLI 工具（lark-cli），通过 Cowork 模式与 AI 助手协作完成安装、配置和基本操作。

---

## 主要步骤

### 1. 安装飞书 CLI

- 使用 npm 全局安装：`npm install -g @larksuite/cli`
- 安装 AI Skills：`npx skills add larksuite/cli -y -g`
- 安装版本：**1.0.40**

### 2. 遇到的环境限制

- Cowork 沙箱环境没有互联网访问权限（npm、GitHub 等外网被代理白名单拦截）
- CLI 安装在宿主机（Mac）上，AI 助手无法直接调用
- 通过桥接脚本（bridge.sh + cmd.txt）实现 AI 写命令 → 用户执行 → 结果回传的协作模式

### 3. 应用配置

- 先后使用了两个飞书应用：
  - ~~`cli_aa9f8566db789ccb`~~（初始应用，后切换）
  - ✅ `cli_aa9f80003e7a1bcf`（最终使用的应用）
- 通过 `lark-cli config init` 完成 App ID 和 App Secret 的配置

### 4. 身份认证

- **Bot 身份**: ✅ 已就绪（ready）
- **用户身份**: ❌ 未登录（missing）
- 当前使用 Bot 身份进行 API 调用

### 5. 未完成的操作

- 搜索联系人"罗光辉"——需要 `contact:user:search` 权限，当前未授权
- 发送消息——需要先获取用户 open_id

---

## 后续待办

- [ ] 登录用户身份：`lark-cli auth login --recommend`
- [ ] 申请通讯录搜索权限：`contact:user:search`
- [ ] 搜索联系人并发消息
