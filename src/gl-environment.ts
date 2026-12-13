import {
  DefaultContext,
  DrawCommand,
  DynamicVariable,
  DynamicVariableFn,
  Regl,
  Resource,
} from 'regl';

export type Precision = 'lowp' | 'mediump' | 'highp';

export interface GlEnvironment {
  defaultUniforms: {
    [name: string]: DynamicVariable<any> | DynamicVariableFn<any, any, any>;
  };
  height: number;
  precision: Precision;
  regl: Regl;
  width: number;
}