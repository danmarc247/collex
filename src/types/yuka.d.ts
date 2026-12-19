declare module 'yuka' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
  }
  export class SteeringBehavior {
    active: boolean;
    weight: number;
    /** Adds or writes this behaviour's steering force for the vehicle into `force` and returns it. */
    calculate(vehicle: Vehicle, force: Vector3, delta?: number): Vector3;
  }
  export class SeekBehavior extends SteeringBehavior {
    target: Vector3;
    constructor(target?: Vector3);
  }
  export class ArriveBehavior extends SteeringBehavior {
    target: Vector3;
    deceleration: number;
    tolerance: number;
    constructor(target?: Vector3, deceleration?: number, tolerance?: number);
  }
  export class FleeBehavior extends SteeringBehavior {
    target: Vector3;
    panicDistance: number;
    constructor(target?: Vector3, panicDistance?: number);
  }
  export class SeparationBehavior extends SteeringBehavior {}
  export class SteeringManager {
    add(behavior: SteeringBehavior): this;
    remove(behavior: SteeringBehavior): this;
  }
  export class GameEntity {
    position: Vector3;
    neighbors: GameEntity[];
    updateNeighborhood: boolean;
    neighborhoodRadius: number;
  }
  export class Vehicle extends GameEntity {
    velocity: Vector3;
    maxSpeed: number;
    maxForce: number;
    steering: SteeringManager;
  }
  export class EntityManager {
    entities: GameEntity[];
    add(entity: GameEntity): this;
    remove(entity: GameEntity): this;
    update(delta: number): this;
    clear(): this;
  }
}
