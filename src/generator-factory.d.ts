export type SetFunctionArg = {
  name: string, 
  type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord', 
  glsl: string, 
  inputs?: {

  }[],
  dependencies?: string[]
}