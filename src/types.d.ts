import Output from "./output.js"

export type SetFunctionArg = {
  name: string, 
  type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord', 
  glsl: string, 
  inputs?: {

  }[],
  dependencies?: string[]
}

export type GlslTransform = {
  name: string,
  type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord', 
  glslFunction: string,
  glsl: string,
  dependencies: string[]
}

import GeneratorFactory from "./generator-factory.js"
import GlslSource from "./glsl-source.js"

export type GeneratorFactoryArgs = Pick<GeneratorFactory, 'defaultUniforms'> & {
  defaultUniforms: GeneratorFactory['defaultUniforms'],
  defaultOutput: Output,
  extendTransforms?: SetFunctionArg[] | SetFunctionArg,
  changeListener?: GeneratorFactory['changeListener'],
}

export type GlslSourceGenerator = (...args: any[]) => GlslSource

export type GlslTransformFunction = (...args: any[]) => GlslSource