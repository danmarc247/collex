declare module 'kompute' {
  export class Vector3D {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    getLength(): number;
    normalize(): this;
  }

  export class Steerable {
    id: string;
    position: Vector3D;
    velocity: Vector3D;
    maxSpeed: number;
    maxAcceleration: number;
    constructor(id: string, position: Vector3D, size: Vector3D);
    setTargetPosition(target: Vector3D): void;
    setBehavior(behavior: SteeringBehavior): void;
    update(): void;
  }

  export class SteeringBehavior {
    compute(steerable: Steerable): { linear: Vector3D; angular: number };
  }

  export class SeekBehavior extends SteeringBehavior {
    constructor();
  }

  export class ArriveBehavior extends SteeringBehavior {
    satisfactionRadius: number;
    slowDownRadius: number;
    constructor(opts?: { satisfactionRadius?: number; slowDownRadius?: number });
  }

  export class SeparationBehavior extends SteeringBehavior {
    constructor(threshold?: number, decayCoefficient?: number);
  }

  export class BlendedSteeringBehavior extends SteeringBehavior {
    constructor(definitions: Array<{ behavior: SteeringBehavior; weight: number }>);
  }

  export class World {
    constructor(width: number, height: number, depth: number, binSize: number);
    insertEntity(entity: Steerable): void;
    removeEntity(entity: Steerable): void;
  }
}
