export type Arm = "N" | "E" | "S" | "W";
export type VehicleType = "car" | "bus" | "truck" | "ambulance" | "bike";
export type ApproachSign = "stop" | "yield" | "priority-road" | null;

export interface SceneVehicle {
  id: string;
  type: VehicleType;
  from: Arm;
  to: Arm;
  color?: "blue" | "red" | "amber" | "green" | "white" | "graphite";
  siren?: boolean;
}

export interface Scene {
  layout: "cross";
  approaches: Partial<Record<Arm, { sign?: ApproachSign }>>;
  priority?: Arm[];
  vehicles: SceneVehicle[];
}

/** Correct order: groups of vehicle ids; vehicles inside one group may go simultaneously. */
export type CorrectOrder = string[][];

export function isCorrectOrder(answer: string[], order: CorrectOrder) {
  const total = order.reduce((n, g) => n + g.length, 0);
  if (answer.length !== total) return false;
  let i = 0;
  for (const group of order) {
    const slice = answer.slice(i, i + group.length).sort();
    const expect = [...group].sort();
    if (slice.join("|") !== expect.join("|")) return false;
    i += group.length;
  }
  return true;
}
