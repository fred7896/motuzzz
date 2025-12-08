# Wordle Multiplayer - Frontend

A multiplayer Wordle game built with React 18, TypeScript, and Vite.

## 🚀 Technologies

- **React 18** - UI Library
- **TypeScript** - Type Safety
- **Vite** - Build Tool & Dev Server
- **Zustand** - State Management
- **React Router v6** - Routing
- **Socket.io-client** - Real-time Communication
- **Less** - CSS Preprocessing
- **Axios** - HTTP Client

## 📁 Project Structure

```
frontend/
├── src/
│   ├── assets/
│   │   └── styles/
│   │       ├── variables.less   # Design tokens
│   │       ├── mixins.less      # LESS mixins
│   │       └── global.less      # Global styles
│   ├── components/
│   │   ├── common/              # Button, Input, Modal, etc.
│   │   ├── game/                # Grid, Tile, Keyboard
│   │   ├── leaderboard/         # Leaderboard components
│   │   └── layout/              # Header, Footer, Sidebar
│   ├── pages/
│   │   ├── Home.tsx             # Landing page
│   │   ├── Game.tsx             # Game page
│   │   ├── Leaderboard.tsx      # Rankings
│   │   ├── Profile.tsx          # User profile
│   │   └── Auth/                # Login & Register
│   ├── store/
│   │   ├── authStore.ts         # Authentication state
│   │   ├── gameStore.ts         # Game state
│   │   └── uiStore.ts           # UI state (modals, toasts, theme)
│   ├── services/
│   │   ├── api.ts               # Axios configuration
│   │   ├── socket.ts            # Socket.io configuration
│   │   └── auth.service.ts      # Auth API calls
│   ├── hooks/
│   │   ├── useAuth.ts           # Authentication hook
│   │   ├── useSocket.ts         # Socket.io hook
│   │   └── useGame.ts           # Game logic hook
│   ├── types/
│   │   └── index.ts             # TypeScript types
│   ├── utils/
│   │   └── helpers.ts           # Utility functions
│   ├── App.tsx                  # Main app component
│   ├── main.tsx                 # Entry point
│   └── vite-env.d.ts            # Vite type declarations
├── public/
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## 🛠️ Installation

1. **Install dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Create environment file:**
   ```bash
   cp .env.example .env
   ```

3. **Configure environment variables:**
   ```env
   VITE_API_URL=http://localhost:3000
   VITE_SOCKET_URL=http://localhost:3000
   ```

## 🚀 Development

Start the development server:

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

## 📦 Build

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## 🎮 Game Modes

- **Daily Challenge** - Same word for everyone, once per day
- **Practice** - Unlimited random words
- **Multiplayer** - Compete with friends in real-time

## 🎨 Theming

The app supports light and dark themes. Theme preference is stored in localStorage and can be toggled in the header.

### CSS Variables (Less)

- Colors: `@color-correct`, `@color-present`, `@color-absent`
- Spacing: `@spacing-xs` through `@spacing-3xl`
- Typography: `@font-size-xs` through `@font-size-3xl`
- Breakpoints: `@breakpoint-xs` through `@breakpoint-2xl`

## 📡 API Integration

The frontend communicates with the backend via:

1. **REST API** (Axios) - For CRUD operations
   - Authentication
   - User profiles
   - Leaderboard data

2. **WebSocket** (Socket.io) - For real-time features
   - Game state synchronization
   - Player progress updates
   - Chat messages

## 🔐 Authentication

- JWT-based authentication
- Access tokens stored in localStorage
- Automatic token refresh on expiration
- Protected routes with React Router

## 🧪 Testing

```bash
npm run lint
```

## 📄 License

MIT