## 1. Stack core

- [x] 1.1 Read `src/game/hud/index.ts`, `overlayMachine.ts` and the pause logic in `src/game/game.ts`; record in `design.md` which screens pause the simulation today
- [x] 1.2 Failing unit tests `tests/unit/hud/menuStack.test.ts`: push, pop, replace, clear, duplicate push, depth 4, flow change clears, Escape rule per root screen
- [ ] 1.3 `src/game/hud/menu/stack.ts`: pure reducer and the screen registry type
- [ ] 1.4 Port `tests/unit/hud/overlayMachine.test.ts` cases to the stack

## 2. DOM binding

- [x] 2.1 Failing browser tests `tests/browser/menuStack.browser.test.ts`: inert below, focus on push, focus return, Tab trap, opener removed, scrim, held Escape
- [ ] 2.2 `src/game/hud/menu/stackView.ts`: mount, `inert`, dim, scrim, focus handling; remove focus return from `dialog.ts`
- [ ] 2.3 Move the HUD Escape rule and open states in `src/game/hud/index.ts`, `menus.ts`, `settings.ts` and station panels onto the stack; delete `overlayMachine.ts`

## 3. Input

- [x] 3.1 Failing unit tests for pad menu edges, repeat timing (0, 350, 460, 570, 680 ms) and the 0.5 stick threshold, with a fake clock
- [x] 3.2 `src/engine/input.ts` menu edges and `src/game/hud/menu/menuInput.ts`; menu input is swallowed while a screen is open

## 4. Motion and look

- [ ] 4.1 Failing browser tests: 190 ms budget, same-frame push under reduced motion and `?test=1`, computed focus ring, no box-shadow
- [ ] 4.2 Make the tests pass; no new colours or effects

## 5. Review

- [ ] 5.1 Owner confirms that no screen looks or moves different from today and signs off the focus and Escape behaviour
