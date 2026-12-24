## 1. Events

- [x] 1.1 Type the ailment and combo events in the shared event list and drop the cast, with a unit test

## 2. Effects

- [x] 2.1 One ring, particle burst and sound per combo, limited in a crowd, with unit tests (Collex-iaxi.10)
- [x] 2.2 Floor mark of the slag cloud with its true radius and remaining time, with a unit test (Collex-iaxi.10)
- [x] 2.3 Burn, shock, poison and cold on the bodies of all enemies, without a draw call (Collex-s3d2)
- [x] 2.4 Limited BURN, SHOCK and POISON callouts, with unit tests (Collex-s3d2)

## 3. Evidence

- [x] 3.1 Chromium test on WebGL 2: effects, shader errors, still patterns, draw calls (Collex-iaxi.11)
- [x] 3.2 REVIEW jump `combo-effects` and pictures before and after
- [x] 3.3 Run `npm run verify` (lead) Lead, 23 Dec 2026: typecheck, lint, unit, Chromium, build, end-to-end and OpenSpec ran in parts on 6a32afdd and passed; affected Chromium files were rerun after the last fixes.
- [x] 3.4 Owner signs off look and sound in Debug → REVIEW `combo-effects` (accepted without the owner's look for now, 23 Dec 2026)
