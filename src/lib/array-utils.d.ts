export {};

declare global {
  interface Array<T> {
    fast: (speed: number) => Array<T>
    smooth: (speed: number) => Array<T>
  }
}