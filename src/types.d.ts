import Output from "./output.js"

export type SetFunctionArg = {
  name: string, 
  glsl: string, 
  dependencies?: string[]
} & (
  {type: 'util' } |
  {type: 'src'|'coord'|'color'|'combine'|'combineCoord'|'colorf'|'renderpass', inputs: InputType[]} 
)

export type GlslTransform = {
  name: string,
  returnType: string
  inputs: InputType[],
  dependencies: string[]
  fixedArgs: number,
} & (
  { type: 'src'|'coord'|'color'|'combine'|'util'|'combineCoord'|'renderpass' } |
  { type: 'colorf', glsl: string}
)

export type InputType = {
  default?: UserArgType,
  type: 'vec2'|'vec4'|'float'|'sampler2D',
  name: string,
  isUniform?: boolean,
}
export type UserArgType = number | function | string | GlslSource;

export type GlslTransformDataCallData = {
  name: string,
  transform: GlslTransform,
  userArgs: UserArgType[],
}
export type Uniform<T extends UserArgType> = {
  name: string,
  value: (context, props, batchId) => T,
  type: string,
}

import GeneratorFactory from "./generator-factory.js"
import GlslSource from "./glsl-source.js"
import { TextureImageData } from "regl"
import { GlslChain } from "./generate-glsl.js"

export type GeneratorFactoryArgs = Pick<GeneratorFactory, 'defaultUniforms'> & {
  defaultUniforms: GeneratorFactory['defaultUniforms'],
  defaultOutput: Output,
  extendTransforms?: SetFunctionArg[] | SetFunctionArg,
  changeListener?: GeneratorFactory['changeListener'],
}

export type GlslSourceGenerator = (...args: UserArgType[]) => GlslSource

export type GlslTransformFunction = (...args: UserArgType[]) => GlslSource

export type GlslFunction = {
  name: string,
  glsl: string,
}
export type FormattedArg = {
  name: string,
  type: InputType['type'],
} & (
  {isUniform: true} & Uniform |
  {isUniform: false, value: string | GlslChain }
)

export type FormatArguments = (transform: GlslTransformDataCallData) => FormattedArg[]

export type Canvas = HTMLCanvasElement //|OffscreenCanvas

export type PatchBay = {
  initSource: (streamName) => void,
  on: (event: 'got video', callback: ((streamName: string, video: TextureImageData) => void)) => void,
}