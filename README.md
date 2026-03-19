# UMKC SmartRoom 🎓

## 资源公平性与信用驱动的自习室管理系统

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

### 项目概述

UMKC SmartRoom 是一套针对 Miller Nichols Library 自习室预约系统的智能化解决方案，通过信用评分、动态释放和候补机制，有效解决"幽灵预约"（No-show）问题，提升校园公共资源的利用效率。

### 核心功能

- 🏆 **RoomTrust™ 信用评分引擎**：量化用户行为，激励诚信使用
- ⚡ **动态释放机制**：15分钟自动检测，即时回收闲置资源
- 📋 **智能候补系统**：算法驱动的公平排队机制
- 🔐 **SSO 单点登录**：与 UMKC Azure AD 无缝集成
- 📱 **QR + GPS 签到**：双重验证防止虚假签到

### 技术栈

**前端**
- React 18+ with TypeScript
- Tailwind CSS for UI
- React Query for data fetching
- Zustand for state management

**后端**
- Node.js + Express
- PostgreSQL 数据库
- Redis 缓存层
- JWT + OAuth 2.0 认证

**集成**
- LibCal API (Springshare)
- UMKC Shibboleth/Azure AD
- Geolocation API
- QR Code Generator

### 项目结构

```
umkc-smartroom/
├── frontend/          # React 前端应用
├── backend/           # Express API 服务
├── database/          # 数据库架构和迁移
├── docs/              # 项目文档和流程图
└── README.md
```

### 快速开始

#### 前端开发

```bash
cd frontend
npm install
npm run dev
```

#### 后端开发

```bash
cd backend
npm install
npm run dev
```

### 预期效果

- 📊 减少 **30%+** 无效预约时长
- 👥 提升学生公共资源意识
- ⚙️ 降低管理员人工巡查负担

### 路线图

- [x] Phase 1: 原型开发
- [ ] Phase 2: Miller Nichols Library 试点（5间自习室，2周）
- [ ] Phase 3: 全校推广

### 贡献者

本项目由 UMKC 学生发起，旨在申请 Friends of the UMKC Library 奖学金。

### 许可证

MIT License - 详见 LICENSE 文件

---

*Built with ❤️ for UMKC Community*
