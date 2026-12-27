This is an Expo/React Native mobile application written in **plain JavaScript**. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Language & Project Structure

- Write all app code in **plain JavaScript (`.js`)** — do **not** introduce TypeScript (`.ts`/`.tsx`) or `expo-router` (`src/app/`) unless explicitly requested.
- Project layout:
  - `App.js`: root entry wrapping `AuthProvider` and `SocketProvider`
  - `src/config/api.js`: centralized `SERVER_URL` and `API_URL` driven by `EXPO_PUBLIC_API_URL`
  - `src/api/`: Axios client (`client.js`) and endpoint modules (`auth.js`, `profile.js`, `discover.js`, `chat.js`)
  - `src/context/`: React Contexts (`AuthContext.js`, `SocketContext.js`)
  - `src/navigation/`: React Navigation navigators (`index.js`, `MainTabs.js`)
  - `src/screens/`: screen components

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server (use npx.cmd on Windows PowerShell if scripts are disabled)
npx expo-doctor             # diagnose dependency and config issues
npx expo install --check    # verify installed packages match the current Expo SDK
npx expo install --fix      # fix incompatible package versions
```

Verify dependency compatibility (`npx expo install --check`) and bundle/parse health before declaring any task done.

## Navigation & Routing

- Use **React Navigation** (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`) — **not** Expo Router.
- Define stack routes in `src/navigation/index.js` (Auth stack vs `ProfileSetup` vs `MainTabs` + `Chat`) and tab routes in `src/navigation/MainTabs.js` (`Discover`, `Matches`, `Profile`).
- Pass/receive screen params via `navigation.navigate(screenName, params)` and `route.params`.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `npx eas-cli@latest <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
