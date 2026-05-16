# RestoAI Mobile

React Native + Expo app for the RestoAI restaurant platform. Single codebase, three roles (Diner / Waiter / Manager), AI-assisted ordering and operations.

## Stack

- **Expo SDK 51** + TypeScript
- **expo-router** — file-based routing with typed routes
- **@tanstack/react-query** — server state with auto-refresh
- **zustand** + AsyncStorage — cart & role persistence
- **expo-linear-gradient** — warm hero gradients
- **@expo/vector-icons** — Ionicons throughout
- Custom design system (warm & appetizing palette)

## Quick start

The backend must be running first — see `../backend/README.md`.

```bash
cd D:\Dev\RestoAI\mobile
npm install
npm start
```

A QR code will print in your terminal.

**Easiest preview options (in order of how fast they are):**

1. **Web preview** — press `w` after `npm start`. Opens in your browser instantly. Good for layout iteration.
2. **Expo Go on your phone** — install Expo Go from the App Store / Play Store, scan the QR code with your phone's camera (iOS) or Expo Go's scanner (Android). Your phone and computer must be on the same Wi-Fi.
3. **Android emulator** — press `a`. Requires Android Studio + a configured AVD.
4. **iOS simulator** — press `i`. Requires Xcode + macOS (so this is a no-go on Windows; use options 1, 2 above).

## Connecting to the backend

The API base URL is in `app.json` under `extra.apiBaseUrl` (default: `http://localhost:4000/api/v1`).

Important platform notes:

- **Web preview** + **iOS simulator** — `localhost` works.
- **Android emulator** — `localhost` doesn't reach the host. The client automatically rewrites it to `10.0.2.2`.
- **Phone (Expo Go)** — `localhost` from your phone is the phone itself. You need to use your computer's LAN IP. Find it with `ipconfig` (look for "IPv4 Address") and set `apiBaseUrl` in `app.json` to e.g. `http://192.168.1.42:4000/api/v1`.

If the role picker shows "Backend: connecting…" forever, the API isn't reachable.

## Folder layout

```
mobile/
├── app/                       expo-router file-based routes
│   ├── _layout.tsx            root providers (QueryClient, SafeArea)
│   ├── index.tsx              role picker
│   ├── (diner)/               diner experience
│   │   ├── _layout.tsx        bottom tabs
│   │   ├── index.tsx          home (categories, featured)
│   │   ├── menu.tsx           menu list with category filter
│   │   ├── item/[id].tsx      item detail with modifiers + qty
│   │   ├── cart.tsx           cart + table picker + place order
│   │   ├── orders.tsx         order tracking
│   │   └── ai.tsx             AI chef (placeholder)
│   ├── (waiter)/              waiter experience
│   │   ├── _layout.tsx
│   │   ├── index.tsx          tables grid (status-colored)
│   │   ├── orders.tsx         active orders + status advancement
│   │   └── kitchen.tsx        kitchen ticket view
│   └── (manager)/             manager experience
│       ├── _layout.tsx
│       ├── index.tsx          KPI dashboard + live orders
│       ├── orders.tsx         all orders
│       ├── inventory.tsx      ingredients with low-stock badge
│       └── copilot.tsx        manager copilot (placeholder)
├── src/
│   ├── theme/                 colors, typography, spacing, shadows
│   ├── components/            Text, Screen, Button, Card, Badge, Chip, Input
│   ├── api/                   client, queries (React Query), types
│   ├── store/                 role, cart (zustand + AsyncStorage)
│   └── lib/                   formatting helpers
├── app.json                   Expo config + extra.apiBaseUrl
├── package.json
└── tsconfig.json
```

## Implemented in this phase

- Role picker that persists choice across launches
- Diner: home, menu, item detail with modifiers, cart with table selection, place-order flow, live order tracking
- Waiter: tables grid, active orders with one-tap status advancement, kitchen view
- Manager: KPI dashboard (today's revenue, orders, occupancy, active), live orders feed, inventory with low-stock alerts
- Cart persists across app restarts
- All data hits the real backend; auto-refresh every 5–10s where it matters

## Next phase (not yet built)

- **AI Agent backend** — `/api/v1/agent` with Claude tool-calling against existing endpoints
- **AI chat UI** — streaming chat for diner (menu assistant), waiter (voice-to-order), manager (copilot)
- **Voice input** — speech-to-text on mobile via `expo-speech-recognition`
- **Polish** — Reanimated transitions, skeletons, pull-to-refresh, haptics on key actions
