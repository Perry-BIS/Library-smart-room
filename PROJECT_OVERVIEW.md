# UMKC SmartRoom 项目快速概览

## 📁 项目结构

```
umkc-smartroom/
├── frontend/                    # React 前端应用
│   ├── src/
│   │   ├── pages/              # 页面组件
│   │   │   └── Dashboard.jsx   # 仪表盘
│   │   ├── stores/             # Zustand 状态管理
│   │   │   └── authStore.js    # 用户认证状态
│   │   ├── App.jsx             # 主应用路由
│   │   ├── main.jsx            # 应用入口
│   │   └── index.css           # 全局样式
│   ├── package.json            # 前端依赖
│   ├── vite.config.js          # Vite 配置
│   └── tailwind.config.js      # Tailwind CSS 配置
│
├── backend/                     # Node.js + Express API
│   ├── src/
│   │   ├── services/           # 核心业务逻辑
│   │   │   ├── CreditScoringEngine.js      # 信用评分引擎
│   │   │   ├── DynamicReleaseManager.js    # 动态释放管理
│   │   │   └── WaitlistManager.js          # 候补队列管理
│   │   └── server.js           # Express 服务器主文件
│   ├── package.json            # 后端依赖
│   └── .env.example            # 环境变量模板
│
├── database/                    # 数据库相关
│   └── schema.sql              # PostgreSQL 数据库架构
│
├── docs/                        # 项目文档
│   ├── PROJECT_ABSTRACT_EN.md                    # 英文项目摘要
│   ├── SYSTEM_FLOW_DIAGRAMS.md                   # 系统流程图（Mermaid）
│   ├── IMPLEMENTATION_GUIDE.md                   # 实施指南
│   └── SCHOLARSHIP_APPLICATION_SUPPLEMENT_CN.md  # 奖学金申请补充材料
│
└── README.md                    # 项目说明

```

## 🚀 快速开始

### 环境要求

- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- Git

### 安装步骤

```bash
# 1. 克隆项目（如果从 GitHub）
git clone https://github.com/yourusername/umkc-smartroom.git
cd umkc-smartroom

# 2. 安装后端依赖
cd backend
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 文件填入数据库信息

# 4. 初始化数据库
psql -U postgres -c "CREATE DATABASE umkc_smartroom;"
psql -U postgres -d umkc_smartroom -f ../database/schema.sql

# 5. 启动后端服务
npm run dev
# 后端运行在 http://localhost:5000

# 6. 安装前端依赖（新终端）
cd ../frontend
npm install

# 7. 启动前端开发服务器
npm run dev
# 前端运行在 http://localhost:3000
```

## 🔑 核心功能模块

### 1. RoomTrust™ 信用评分引擎

**文件位置：** `backend/src/services/CreditScoringEngine.js`

**核心方法：**
- `processCheckIn()` - 处理签到并更新积分
- `processEarlyCheckout()` - 奖励提前释放
- `processNoShow()` - 惩罚未签到
- `canUserReserve()` - 检查预约权限

**积分规则：**
- ✅ 准时签到：+5 分
- ✅ 提前释放（≥15分钟）：+2 分
- ⚠️ 迟到签到（15-20分钟）：-10 分
- ❌ 无故缺席：-25 分

### 2. 动态释放管理器

**文件位置：** `backend/src/services/DynamicReleaseManager.js`

**核心功能：**
- 每分钟检测未签到的预约
- 15分钟后自动释放房间
- 触发候补队列通知

**运行方式：** Cron 定时任务（后台自动运行）

### 3. 智能候补系统

**文件位置：** `backend/src/services/WaitlistManager.js`

**优先级算法：**
```
Priority Score = (信用分 / 120 × 100) × 0.7 + 等待时长权重 × 0.3
```

**通知策略：** 房间释放时通知前 3 名候补用户

## 📊 数据库架构

**核心表：**
1. `users` - 用户信息和信用分
2. `study_rooms` - 自习室信息（包含 QR 码和 GPS 坐标）
3. `reservations` - 预约记录
4. `waitlist` - 候补队列
5. `credit_history` - 积分变动历史
6. `notifications` - 系统通知

**查看完整架构：** `database/schema.sql`

## 🎯 关键文档

| 文档 | 描述 | 适用对象 |
|------|------|----------|
| [PROJECT_ABSTRACT_EN.md](docs/PROJECT_ABSTRACT_EN.md) | 英文项目摘要 | 奖学金申请 |
| [SYSTEM_FLOW_DIAGRAMS.md](docs/SYSTEM_FLOW_DIAGRAMS.md) | 系统流程图（Mermaid） | 技术评审 |
| [IMPLEMENTATION_GUIDE.md](docs/IMPLEMENTATION_GUIDE.md) | 三阶段实施计划 | 项目管理 |
| [SCHOLARSHIP_APPLICATION_SUPPLEMENT_CN.md](docs/SCHOLARSHIP_APPLICATION_SUPPLEMENT_CN.md) | 奖学金申请补充材料（中文） | 奖学金申请 |

## 🧪 测试

```bash
# 后端单元测试
cd backend
npm test

# API 健康检查
curl http://localhost:5000/health
```

## 📈 预期效果

- 📉 减少无效预约 **30%+**
- 📊 平均信用分维持 **85+**
- ⏱️ 节省管理时间 **5 小时/周**
- 👥 提升学生满意度至 **4.5/5**

## 🛠️ 技术栈

**前端：**
- React 18 + Vite
- TailwindCSS
- Zustand (状态管理)
- React Query (数据获取)

**后端：**
- Node.js + Express
- PostgreSQL (关系数据库)
- Redis (缓存)
- JWT (身份验证)

**集成：**
- LibCal API (Springshare)
- UMKC Azure AD SSO
- QR Code + GPS 签到

## 📞 联系方式

**项目负责人：** [您的姓名]  
**邮箱：** [your-email@umkc.edu]  
**GitHub：** [github.com/yourusername](https://github.com)

## 📄 许可证

MIT License - 详见 LICENSE 文件

---

**状态：** ✅ 原型已就绪，等待试点部署
**最后更新：** 2026年2月24日

*Built with ❤️ for UMKC Community*
