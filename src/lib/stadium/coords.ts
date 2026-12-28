export const STADIUM_BASE_COORDS = {
  home: [0, 0, 0],
  first: [4.5, 0, -4.5],
  second: [0, 0, -9.0],
  third: [-4.5, 0, -4.5],
  mound: [0, 0.17, -4.5],
  catcher: [0, 0, 1.32],
  umpire: [0, 0, 2.08],
  batterRightBox: [-0.72, 0, 0.08],
  batterLeftBox: [0.72, 0, 0.08],
} as const satisfies Record<string, readonly [number, number, number]>;

export const STADIUM_DEFENSE_COORDS = {
  P: [0, 0.17, -4.5],
  C: [0, 0, 1.32],
  "1B": [4.8, 0, -5.6],
  "2B": [2.2, 0, -8.5],
  SS: [-2.2, 0, -8.5],
  "3B": [-4.8, 0, -5.6],
  LF: [-7.6, 0, -12.6],
  CF: [0, 0, -15.2],
  RF: [7.6, 0, -12.6],
} as const satisfies Record<string, readonly [number, number, number]>;

export type StadiumBaseCoordKey = keyof typeof STADIUM_BASE_COORDS;
export type StadiumDefenseCoordKey = keyof typeof STADIUM_DEFENSE_COORDS;
