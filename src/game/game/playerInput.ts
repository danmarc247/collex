/** Turns keyboard, mouse and gamepad into the actions of the next simulation step, once per rendered frame. */
import type { InputState } from '../../engine/input';
import { observeTargets } from '../../sim/observations';
import { cancelTravel } from '../../sim/systems';
import { PLAYER } from '../../sim/tuning';
import { type Actions, type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { createAttackLock, type LockTarget } from '../attackLock';
import { CAMERA, type CameraRig } from '../camera';
import type { Flow } from '../flow';
import type { Hud } from '../hud';
import { createSkillLatch } from '../skillLatch';
import type { CursorMode } from '../view/cursor';
import { assistedAim, createAttackToggle } from './attackAids';
import { type ClickOrders, createClickOrders, type Hovered } from './clickOrders';
import type { HeroPosition } from './heroPosition';
import { operatorTarget } from './operatorTarget';
import { attackRange, enemyNear, gearNear, type Point, stationNear } from './targets';
import type { WorldTerminal } from './worldTerminal';

/** How far from the hero the aim point lies when no mouse sets it, metres. */
const AIM_REACH = 6;
const ZOOM_PRESETS = [10.5, 15.5, 22] as const;

/** Apply the current frame's orbit and zoom input to the camera. */
export function applyCameraInput(
  input: InputState,
  rig: Pick<CameraRig, 'rotate' | 'zoom'>,
  dt: number,
): void {
  const turn = (input.held('camRight') ? 1 : 0) - (input.held('camLeft') ? 1 : 0) + input.pad.camTurn;
  if (turn !== 0) rig.rotate(turn * CAMERA.turnRate * dt);
  if (input.orbitDrag !== 0) rig.rotate(-input.orbitDrag * 0.006);
  if (input.wheel !== 0) rig.zoom(input.wheel);
  if (input.keyZoom) rig.zoom(input.keyZoom * 3 * dt);
}

export interface PlayerInput {
  /** What the hero does in the next step; the same object all the time. */
  readonly actions: Actions;
  /** The point on the ground he aims at. */
  readonly aim: Point;
  /** What the ground cursor shows. */
  readonly cursor: Readonly<{ mode: CursorMode; talk: boolean } & Point>;
  /** Reads the devices. `dt` is the time since the last frame, for turning the camera. */
  read(dt: number): void;
  /** Moves the presses held since the last step into `actions`, so that each press counts once. */
  takeLatched(): void;
  /** Moves held skill presses into other actions, for steps that do not come from the devices. */
  takeSkills(into: Actions): void;
  castSlot(slot: number): void;
  pickUp: ClickOrders['pickUp'];
  /** A menu is open: no steering, but a walk to a clicked place goes on. */
  pause(): void;
  travel(goal: Point): void;
  /** The terminal is in use: stand still and stop walking. */
  halt(): void;
  /** Forgets everything held down. */
  release(): void;
}

export function createPlayerInput(deps: {
  reviewWalk?: boolean;
  aids?(): { attackToggle: boolean; aimAssist: boolean };
  ctx: Pick<import('../view/types').ViewContext, 'hubOperators' | 'hubCrew'>;
  sim: Sim;
  input: InputState;
  rig: CameraRig;
  hero: HeroPosition;
  flow: Flow;
  hud: Pick<Hud, 'toggleInventory' | 'toggleSkillLoadout' | 'toggleTacticalMap' | 'toggleWorldAtlas'>;
  terminal: Pick<WorldTerminal, 'click' | 'tryActivate'>;
  command(cmd: Command): void;
  /** Opens the panel of the station next to the hero; false when there is none. */
  openNearStation(): boolean;
}): PlayerInput {
  const { sim, input, rig, flow, hud, terminal, command, openNearStation } = deps;
  const { focus } = deps.hero;
  const actions = noActions();
  const aim = { x: focus.x, z: focus.z };
  const lock = createAttackLock();
  const toggle = createAttackToggle();
  // Query only when a lock needs to be resolved, never during ordinary ground movement.
  const enemies: Iterable<LockTarget> = {
    [Symbol.iterator]() {
      return observeTargets(sim, 'enemy');
    },
  };
  let talkingPress = false;
  let heldAttack = false;
  let pendingAttack = false;
  let pressedX = 0,
    pressedZ = 0;
  const cursor = { talk: false, mode: 'hidden' as CursorMode, x: focus.x, z: focus.z };
  const latch = { dodge: false, interact: false };
  const skills = createSkillLatch();
  const orders = createClickOrders({
    sim,
    focus,
    actions,
    command,
    useStation() {
      if (!openNearStation()) latch.interact = true;
    },
    clickTerminal: () => terminal.click(input.pointer.x, input.pointer.y),
  });

  /** Relative to the camera. True when keys or stick ask for it. */
  const readMovement = (basis: ReturnType<CameraRig['basis']>): boolean => {
    const { pad } = input;
    const keyFwd = (input.held('up') ? 1 : 0) - (input.held('down') ? 1 : 0);
    const keySide = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    const fwd = Math.max(-1, Math.min(1, keyFwd + pad.moveY));
    const side = Math.max(-1, Math.min(1, keySide + pad.moveX));
    actions.moveX = basis.fx * fwd + basis.rx * side;
    actions.moveZ = basis.fz * fwd + basis.rz * side;
    // The stride check needs sustained walking. A full key press normally enters the run clip.
    if (deps.reviewWalk) {
      const scale = 2 / (PLAYER.speed * Math.max(1, Math.hypot(fwd, side)));
      actions.moveX *= scale;
      actions.moveZ *= scale;
    }
    return Math.abs(fwd) > 0.01 || Math.abs(side) > 0.01;
  };

  const stickAims = () => Math.hypot(input.pad.aimX, input.pad.aimY) > 0.05;

  // The mouse of a gamepad or keyboard-only player still rests somewhere over the picture; it must not aim.
  let padInHand = false;
  let keyInHand = false;
  let keyWalked = false;
  let zoomPreset = 1;
  let lastPresetDist: number = ZOOM_PRESETS[1];
  const mouse = { x: 0, y: 0 };
  const readDevice = (): void => {
    const { pad, pointer } = input;
    const moved = pointer.x !== mouse.x || pointer.y !== mouse.y;
    mouse.x = pointer.x;
    mouse.y = pointer.y;
    const keyMove = input.held('up') || input.held('down') || input.held('left') || input.held('right');
    const keyAttack =
      (input.held('attack') || input.pressed('attack')) &&
      !input.leftHeld &&
      !input.leftPressed &&
      !input.rightHeld &&
      !input.rightPressed;
    if (moved || input.leftHeld || input.leftPressed || input.rightHeld || input.rightPressed) {
      padInHand = false;
      keyInHand = false;
      keyWalked = false;
    } else if (pad.moveX || pad.moveY || pad.attack || pad.skillPressed.includes(true)) {
      padInHand = true;
      keyInHand = false;
      keyWalked = false;
    } else {
      if (keyMove) keyWalked = true;
      if (keyAttack && keyWalked) {
        keyInHand = true;
        padInHand = false;
      }
    }
  };
  const mousePoints = () => input.pointer.inside && !padInHand && !keyInHand;

  /** The right stick wins over the mouse while it is deflected. With neither, he aims where he looks. */
  const readAim = (basis: ReturnType<CameraRig['basis']>): void => {
    const { pad, pointer } = input;
    if (stickAims()) {
      aim.x = focus.x + (basis.fx * pad.aimY + basis.rx * pad.aimX) * AIM_REACH;
      aim.z = focus.z + (basis.fz * pad.aimY + basis.rz * pad.aimX) * AIM_REACH;
    } else if (mousePoints()) {
      rig.groundPoint(pointer.x, pointer.y, aim);
    } else {
      const pose = deps.hero.pose();
      if (pose) {
        aim.x = focus.x + Math.sin(pose.angle) * AIM_REACH;
        aim.z = focus.z + Math.cos(pose.angle) * AIM_REACH;
      }
    }
    actions.aimX = aim.x;
    actions.aimZ = aim.z;
  };

  const standing = () => input.held('standGround') || input.shiftHeld;

  /** Looks up what is under the cursor and shows it: enemies before stations. */
  const readHovered = (): Hovered & { enemy: LockTarget | null } => {
    const inside = mousePoints() || (input.pointer.inside && stickAims());
    const enemy = inside ? enemyNear(sim, aim.x, aim.z, 1.45) : null;
    const operator =
      inside && !enemy && !standing() && sim.level.theme === 'hub' && !stickAims()
        ? operatorTarget(deps.ctx, sim.level.stations, rig.camera.position, aim)
        : null;
    cursor.talk = !!operator;
    const station =
      operator ?? (!enemy && inside ? stationNear(sim.level.stations, aim.x, aim.z, 1.7) : null);
    if (!inside) cursor.mode = 'hidden';
    else {
      cursor.mode = enemy ? 'enemy' : station ? 'station' : 'ground';
      const at = enemy ?? station ?? aim;
      cursor.x = at.x;
      cursor.z = at.z;
    }
    return { enemy, station, gear: operator ? null : gearNear(sim, aim.x, aim.z, 1.6) };
  };

  const pause = (): void => {
    toggle.reset();
    cancelTravel(actions);
    actions.moveX = actions.moveZ = 0;
    heldAttack = pendingAttack = actions.attack = false;
  };
  const halt = (): void => {
    pause();
    actions.dodge = false;
    actions.interact = false;
    actions.moveTo = null;
  };

  return {
    actions,
    aim,
    cursor,
    /*
     * - WASD, arrows, left stick: walk at once, relative to the camera.
     * - Left button or U on the ground (click or hold): walk toward the cursor.
     * - Left button on an enemy: walk into range and attack. On a station: walk up and open it.
     * - Right button, Shift + left button, J, gamepad A or RT: stand and attack toward the aim.
     */
    read(dt) {
      input.pollGamepad();
      const { pad } = input;
      const basis = rig.basis();
      const rooted =
        input.rightHeld ||
        input.rightPressed ||
        (standing() && (input.held('attack') || input.pressed('attack')));
      const walking = readMovement(basis);
      if (rooted) {
        orders.cancel();
        actions.moveX = actions.moveZ = 0;
      }
      readDevice();
      readAim(basis);
      const under = readHovered();
      const aids = deps.aids?.();
      const toggled = aids?.attackToggle ?? false;
      const down =
        input.rightHeld ||
        input.rightPressed ||
        ((input.held('attack') || input.pressed('attack')) && !input.leftHeld && !input.leftPressed) ||
        pad.attack;
      let attack = toggle.button(down, toggled);
      const button = { pressed: input.leftPressed, shift: standing() };
      // A held click must not overwrite the walk to the station on the next frame.
      if (button.pressed) talkingPress = cursor.talk;
      if (walking) toggle.dropClick();
      const mouse = { held: input.leftHeld, pressed: button.pressed };
      const holding = toggle.click(mouse, under.enemy !== null, toggled);
      const issueOrder = !rooted && (button.pressed || (!talkingPress && holding));
      const order = lock.update({
        held: issueOrder,
        pressed: button.pressed,
        stand: button.shift,
        hover: under.enemy,
        cursor: aim,
        hero: focus,
        reach: attackRange(sim),
        enemies,
      });
      if (issueOrder || attack || walking || input.pressed('stim') || pad.stimPressed) cancelTravel(actions);
      if (issueOrder) {
        if (order.kind === 'stand') {
          button.shift = true;
          toggle.dropClick();
        }
        const target = 'target' in order ? { ...under, enemy: order.target } : under;
        if (orders.hold(target, aim, button)) attack = true;
      }
      if (!input.leftHeld) talkingPress = false;
      orders.arrive();
      if (walking) orders.cancel();
      heldAttack = actions.attack = attack;

      if (input.pressed('dodge') || pad.dodgePressed) latch.dodge = true;
      skills.read(input);
      if (aids?.aimAssist && !under.enemy && !('target' in order) && (attack || skills.pending)) {
        const target = assistedAim(sim, focus, aim, attackRange(sim));
        actions.aimX = target?.x ?? actions.aimX;
        actions.aimZ = target?.z ?? actions.aimZ;
      }
      // A render-only frame (including hit-stop) must not swallow a tap.
      if (attack) {
        pendingAttack = true;
        pressedX = actions.aimX;
        pressedZ = actions.aimZ;
      } else if (toggled || button.pressed) pendingAttack = false;
      if (input.pressed('stim') || pad.stimPressed) command({ type: 'useStim' });
      if (
        (input.pressed('interact') || pad.interactPressed) &&
        !openNearStation() &&
        !terminal.tryActivate()
      ) {
        latch.interact = true;
      }
      if (pad.inventoryPressed) hud.toggleInventory();
      if (pad.skillsPressed) hud.toggleSkillLoadout();
      if (pad.mapPressed) hud.toggleTacticalMap();
      if (pad.atlasPressed) hud.toggleWorldAtlas();
      if (pad.pausePressed) flow.send({ type: 'PAUSE' });
      if (pad.zoomCyclePressed) {
        const cur = rig.view?.distance ?? lastPresetDist;
        if (Math.abs(cur - lastPresetDist) > 3) {
          let nearest = 0;
          for (let i = 1; i < ZOOM_PRESETS.length; i++) {
            const p = ZOOM_PRESETS[i] ?? 15.5;
            const n = ZOOM_PRESETS[nearest] ?? 15.5;
            if (Math.abs(p - cur) < Math.abs(n - cur)) nearest = i;
          }
          zoomPreset = nearest;
        }
        zoomPreset = (zoomPreset + 1) % ZOOM_PRESETS.length;
        const nextDist = ZOOM_PRESETS[zoomPreset] ?? 15.5;
        rig.zoom((nextDist - cur) / CAMERA.zoomStep);
        lastPresetDist = nextDist;
      }
      applyCameraInput(input, rig, dt);
    },
    takeLatched() {
      actions.attack = heldAttack || pendingAttack;
      if (pendingAttack && !heldAttack && !latch.dodge && !skills.pending) {
        actions.aimX = pressedX;
        actions.aimZ = pressedZ;
      }
      pendingAttack = false;
      actions.dodge = latch.dodge;
      actions.interact = latch.interact;
      latch.dodge = latch.interact = false;
      skills.take(actions, deps.hero.pose);
    },
    takeSkills(into) {
      if (skills.pending) skills.take(into, deps.hero.pose);
    },
    castSlot: (slot) => skills.click(slot),
    pickUp: orders.pickUp,
    travel: orders.travel,
    pause,
    halt,
    release() {
      halt();
      actions.skill1 = false;
      actions.skill2 = false;
      actions.skill3 = false;
      actions.skill4 = false;
      latch.dodge = false;
      latch.interact = false;
      skills.clear();
    },
  };
}
