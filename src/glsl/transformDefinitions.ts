import glslFunctions from "./glsl-functions"
import { Texture2D } from 'regl';

export type TransformDefinitionInputTypeFloat = {
  type: 'float';
  default?:
    | number
    | number[]
    | ((context: any, props: any) => number | number[]);
};

export type TransformDefinitionInputTypeSampler2D = {
  type: 'sampler2D';
  default?: Texture2D | number;
};

export type TransformDefinitionInputTypeVec4 = {
  type: 'vec4';
  default?: string | number[];
};

export type TransformDefinitionInputUnion =
  | TransformDefinitionInputTypeFloat
  | TransformDefinitionInputTypeSampler2D
  | TransformDefinitionInputTypeVec4;

export type TransformDefinitionInput = TransformDefinitionInputUnion & {
  name: string;
};

export type BaseTransformDefinition = {
  name: string,
  glsl: string,
  inputs: TransformDefinitionInput[]
}
export type GeneratorTransformDefinition = BaseTransformDefinition & { type: 'src' }
export type ChainTransformDefinition = BaseTransformDefinition & { type: 'coord'|'color'|'combine'|'combineCoord' }


export type TransformDefinition = GeneratorTransformDefinition | ChainTransformDefinition
export type TransformDefinitionType = TransformDefinition['type']

export type ProcessedTransformDefinition = TransformDefinition & {
  processed: true;
}

const blah : TransformDefinition =   {
  name: 'noise',
  type: 'src',
  inputs: [
    {
      type: 'float',
      name: 'scale',
      default: 10,
    },
{
      type: 'float',
      name: 'offset',
      default: 0.1,
    }
  ],
  glsl:
`   return vec4(vec3(_noise(vec3(_st*scale, offset*time))), 1.0);`
}

const allFunctions = glslFunctions();
export const generatorTransforms : TransformDefinition[] = [];
export const modifierTransforms : TransformDefinition[] = [];
allFunctions.forEach((x) => {
  if(x.type == 'src') {
    generatorTransforms.push(x)
  } else {
    modifierTransforms.push(x)
  }
});
