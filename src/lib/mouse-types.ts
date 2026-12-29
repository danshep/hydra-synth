export interface MouseMods {
  shift: boolean;
  alt: boolean;
  control: boolean;
  meta: boolean;
}

export type MouseCallback = (
  buttons: number,
  x: number,
  y: number,
  mods: MouseMods,
) => void;

export interface MouseEventLike {
  buttons?: number;
  which?: number;
  button?: number;
  pageX?: number;
  pageY?: number;
  altKey?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

export interface MouseEventTarget {
  addEventListener(type: string, listener: (ev: MouseEventLike) => void): void;
  removeEventListener(type: string, listener: (ev: MouseEventLike) => void): void;
}

export interface Mouse {
  readonly element: MouseEventTarget;
  enabled: boolean;
  readonly buttons: number;
  readonly x: number;
  readonly y: number;
  readonly mods: MouseMods;
}

export type MouseListenFunction = 
  ((callback: MouseCallback) => void) |
  ((element: MouseEventTarget, callback: MouseCallback) => void)