# Bible Reader (Expo + React Native + TypeScript)

A simple KJV Bible reader app with:
- Home, Reader, and Search screens
- Book/chapter/verse reading controls
- Full-text verse search
- Local bookmarks
- "Find churches near me" deep link to Maps
- SQLite-backed Bible + bookmarks

## Quick start

```bash
npm install
npm run start
```

Then run on iOS/Android simulator or Expo Go.

## Data model

SQLite tables:
- `books`: Bible books and sort order
- `verses`: text by `book_id + chapter + verse`
- `bookmarks`: saved verse references

The app bootstraps from bundled `assets/kjv.sqlite` and auto-recovers if local DB data is missing or partial.

## KJV import options (full dataset not committed)

The repository intentionally avoids committing the full KJV corpus.

### Option A: Import from local file (`data/kjv.json`)

1. Put a local file at `data/kjv.json` with this shape:

```json
{
  "verses": [
    { "book": "Genesis", "chapter": 1, "verse": 1, "text": "..." }
  ]
}
```

2. Run:

```bash
npm run import:kjv
```

This generates/overwrites `assets/kjv.sqlite`.

### Option B: Fetch and import from public-domain source

```bash
npm run fetch:kjv
```

Current source URL (KJV JSON):
- https://raw.githubusercontent.com/aruljohn/Bible-kjv/master/kjv.json

`fetch:kjv` downloads, normalizes to `data/kjv.json`, and runs `import:kjv`.

## Design decisions

- Kept navigation minimal and dependency-light using an in-app screen switcher.
- SQLite is primary storage; schema is created on startup.
- Search uses SQL `LIKE` for simple full-text behavior.
- Church finder uses map deep links requiring no API key.
- Errors and loading states are surfaced in UI.

## Useful commands

```bash
npm install
npm run start
npm run typecheck
npm run import:kjv
npm run fetch:kjv
```

## Run locally (exact steps)

1. `npm install`
2. `npm run start`
3. In Expo CLI, press `i` for iOS, `a` for Android, or scan QR with Expo Go.
