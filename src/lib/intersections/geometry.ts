import type { Arm } from "./types";

// Board: 400 x 400. Roads 96px wide centred at 200. Right-hand traffic.
export const SIZE = 400;
export const ROAD = 96;
export const LO = 200 - ROAD / 2; // 152
export const HI = 200 + ROAD / 2; // 248
const LANE_IN = 24; // lane centre offset from road centre

/** Where a vehicle coming FROM an arm waits, and where it enters the box. */
export function entry(from: Arm) {
  switch (from) {
    case "S": return { wait: { x: 200 + LANE_IN, y: HI + 64 }, edge: { x: 200 + LANE_IN, y: HI + 4 } };
    case "N": return { wait: { x: 200 - LANE_IN, y: LO - 64 }, edge: { x: 200 - LANE_IN, y: LO - 4 } };
    case "E": return { wait: { x: HI + 64, y: 200 - LANE_IN }, edge: { x: HI + 4, y: 200 - LANE_IN } };
    case "W": return { wait: { x: LO - 64, y: 200 + LANE_IN }, edge: { x: LO - 4, y: 200 + LANE_IN } };
  }
}

/** Where a vehicle leaving TOWARDS an arm exits the box and disappears. */
export function exit(to: Arm) {
  switch (to) {
    case "N": return { edge: { x: 200 + LANE_IN, y: LO }, far: { x: 200 + LANE_IN, y: -60 } };
    case "S": return { edge: { x: 200 - LANE_IN, y: HI }, far: { x: 200 - LANE_IN, y: SIZE + 60 } };
    case "E": return { edge: { x: HI, y: 200 + LANE_IN }, far: { x: SIZE + 60, y: 200 + LANE_IN } };
    case "W": return { edge: { x: LO, y: 200 - LANE_IN }, far: { x: -60, y: 200 - LANE_IN } };
  }
}

const vertical = (a: Arm) => a === "N" || a === "S";

export function vehiclePath(from: Arm, to: Arm) {
  const e = entry(from);
  const x = exit(to);
  let mid: string;
  if (vertical(from) === vertical(to)) {
    mid = `L ${x.edge.x} ${x.edge.y}`;
  } else {
    const c = vertical(from) ? { x: e.edge.x, y: x.edge.y } : { x: x.edge.x, y: e.edge.y };
    mid = `Q ${c.x} ${c.y} ${x.edge.x} ${x.edge.y}`;
  }
  return `M ${e.wait.x} ${e.wait.y} L ${e.edge.x} ${e.edge.y} ${mid} L ${x.far.x} ${x.far.y}`;
}

/** Sign post position: on the right-hand verge before the junction. */
export function signPosition(from: Arm) {
  switch (from) {
    case "S": return { x: HI + 10, y: HI + 22 };
    case "N": return { x: LO - 46, y: LO - 58 };
    case "E": return { x: HI + 22, y: LO - 46 };
    case "W": return { x: LO - 58, y: HI + 10 };
  }
}
