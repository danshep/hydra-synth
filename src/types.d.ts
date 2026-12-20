import Output from "./output.js"

export type SetFunctionArg = {
  name: string, 
  type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord', 
  glsl: string, 
  inputs:? InputType[],
  dependencies?: string[]
}

export type GlslTransform = {
  name: string,
  type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord', 
  //glslFunction: string,
  glsl: string,
  returnType: string
  inputs: InputType[],
  dependencies: string[]
}

export type InputType = {
  default?: UserArgType,
  type: string,
  name: string,
  isUniform?: boolean,
}
export type UserArgType = number;

export type GlslTransformDataCallData = {
  name: string,
  transform: GlslTransform,
  userArgs: UserArgType[],
}
export type Uniform = {
  name: string,
  value: string,
  type: string,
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

export type GlslFunction = {
  name: string,
  glsl: string,
}
export type FormattedArg = {
  isUniform: boolean,
  name: string,
  type: string,
  value: any | {transforms: GlslTransformDataCallData[]},
}
export type FormatArguments = (transform: GlslTransformDataCallData, startIndex: number, synth: GeneratorFactory) => FormattedArg[]

