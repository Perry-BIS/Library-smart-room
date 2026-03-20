# UMKC SmartRoom 🎓

## Resource Fairness and Credit-Based Study Room Management

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

### Project Overview

UMKC SmartRoom is an intelligent reservation system tailored for Miller Nichols Library study rooms. It solves the "no-show" problem by combining credit scoring, dynamic release, and waitlist management to improve utilization of shared campus resources.

### Key Features

- 🏆 **RoomTrust™ Credit Scoring Engine**: Quantifies user behavior and rewards responsible use
- ⚡ **Dynamic Release Engine**: Detects and reclaims idle rooms within 15 minutes
- 📋 **Smart Waitlist**: Fair, algorithm-driven queueing and allocation
- 🔐 **SSO Integration**: Seamless authentication with UMKC Azure AD
- 📱 **QR + GPS Check-in**: Dual verification for reliable user validation

### Tech Stack

**Frontend**
- React 18+ with TypeScript
- Tailwind CSS
- React Query
- Zustand for state management

**Backend**
- Node.js + Express
- PostgreSQL
- Redis caching
- JWT + OAuth 2.0 authentication

**Integrations**
- LibCal API (Springshare)
- UMKC Shibboleth/Azure AD
- Geolocation API
- QR Code generator

### Project Structure

```
umkc-smartroom/
├── frontend/          # React frontend app
├── backend/           # Express API server
├── database/          # Database schema and migration
├── docs/              # Documentation and diagrams
└── README.md
```

### Quick Start

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

#### Backend

```bash
cd backend
npm install
npm run dev
```

### Expected Impact

- 📊 Reduce no-show reservation waste by 30%+
- 👥 Improve student awareness of shared resource fairness
- ⚙️ Decrease administrative overhead for room management

### Roadmap

- [x] Phase 1: Prototype
- [ ] Phase 2: Miller Nichols Library pilot (5 rooms, 2 weeks)
- [ ] Phase 3: Campus-wide rollout

### Contributors

Created by UMKC students to support the Friends of the UMKC Library initiative.

### License

MIT License - see LICENSE

---

*Built with ❤️ for the UMKC community*
