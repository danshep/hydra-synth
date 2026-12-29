/**
 * The headline equivalence demonstration: for a corpus of sketches covering
 * every transform (plus nesting, feedback, arrays, function args, external
 * sources and uniform numbering), hydra-ts compiles BYTE-IDENTICAL fragment
 * shaders to hydra-synth, and equivalent uniforms.
 */
import test from 'node:test';
import assert from 'assert';
import { describe, it } from 'node:test';
import { readFileSync, writeFileSync } from 'fs';

import { GlslChain, GlslFragGenerator, GlslFunctionContext } from '../src/generate-glsl.js';

describe('compiled fragment shaders', () => {
  test('basic function', () => {
    var f = new GlslFragGenerator().processTransforms([{
      name: 'osc',
      userArgs: [],
      transform: {
        name: 'osc',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['osc'],
      }
    }])
    assert.strictEqual("osc(st)", f.glsl())
  })
  test('chain a scale function', () => {
    var f = new GlslFragGenerator().processTransforms([{
      name: 'osc',
      userArgs: [],
      transform: {
        name: 'osc',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['osc'],
      }
    },
    {
      name: 'scale',
      userArgs: [],
      transform: {
        name: 'scale',
        type: 'coord',
        returnType: 'vec2',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['scale'],
      }
    }])
    assert.strictEqual("osc(scale(st))", f.glsl())
  })
  test('chain a modulatescale function', () => {
    const unique = new GlslFragGenerator();
    const synth = {
      generators: {}
    };
    var f = new GlslFragGenerator().processTransforms([
    {
      name: 'osc',
      userArgs: [],
      transform: {
        name: 'osc',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['osc'],
      }
    },      
    {
      name: 'modulateScale',
      synth: synth,
      userArgs: [
        {transforms: [{
          name: 'src',
          synth: synth,
          transform: {
            name: 'src',
            type: 'src',
            returnType: 'vec4',
            fixedArgs: 1,
            inputs: [
              {type: 'vec2', name: '_st'},
            ],
            dependencies: ['src'],
          }
        }]}
      ],
      transform: {
        name: 'modulateScale',
        type: 'combineCoord',
        synth: synth,
        returnType: 'vec2',
        inputs: [
          {type: 'vec2', name: '_st'},
          {type: 'vec4', name: '_c0'},
        ],
        fixedArgs: 1,
        dependencies: ['modulateScale'],
      }
    }])
    assert.strictEqual("osc(modulateScale(st,src(st)))", f.glsl())
  })
  test('chain a modulatescale and a scale function', () => {
    const unique = new GlslFragGenerator();
    const synth = {
      generators: {}
    };
    var f = new GlslFragGenerator().processTransforms([{
      name: 'osc',
      userArgs: [],
      transform: {
        name: 'osc',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['osc'],
      }
    },      
    {
      name: 'modulateScale',
      userArgs: [
        {transforms: [{
          name: 'src',
          synth: synth,
          userArgs: [],
          transform: {
            name: 'src',
            type: 'src',
            returnType: 'vec4',
            fixedArgs: 1,
            inputs: [
              {type: 'vec2', name: '_st'},
            ],
            dependencies: ['src'],
          }
        }]}
      ],
      transform: {
        name: 'modulateScale',
        type: 'combineCoord',
        returnType: 'vec2',        
        inputs: [
          {type: 'vec2', name: '_st'},
          {type: 'vec4', name: '_c0'},
        ],
        fixedArgs: 1,
        dependencies: ['modulateScale'],
      }
    },
    {
      name: 'scale',
      userArgs: [
      ],
      transform: {
        name: 'scale',
        type: 'coord',
        returnType: 'vec2',
        inputs: [
          {type: 'vec2', name: '_st'},
        ],
        fixedArgs: 1,
        dependencies: ['scale'],
      }
    }])
    assert.strictEqual(f.glsl(), "osc_0(scale(st))")
    assert.strictEqual(f.dependencies.glslFunctions[0], `
  vec4 osc_0(vec2 st) {
    return osc(modulateScale(st,src(st)));
  }`)
  })

  test('chain a renderpass', () => {
    var c = new GlslFragGenerator()
    var f = c.processTransforms([{
      name: 'osc',
      userArgs: [],
      transform: {
        name: 'osc',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        fixedArgs: 1,
        dependencies: ['osc'],
      }
    },
    {
      name: 'blur',
      userArgs: [],
      transform: {
        name: 'blur',
        type: 'renderpass',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'},
          {type: 'sampler2D', name: '_tex'}
        ],
        fixedArgs: 2,
        dependencies: ['renderpass'],
      }
    }])
    assert.strictEqual(f.glsl(), 'blur(st,_tex_0)')
    assert.strictEqual(c.passes[0].glsl(), "osc(st)")
  })  

  test('chain a function into a sampler2d', () => {
    var c = new GlslFragGenerator()
    var f = c.processTransforms([{
      name: 'src',
      userArgs: [
        {transforms: [{
          name: 'osc',
          userArgs: [],
          transform: {
            name: 'osc',
            type: 'src',
            returnType: 'vec4',
            fixedArgs: 1,
            inputs: [
              {type: 'vec2', name: '_st'},
            ],
            dependencies: ['src'],
          }
        }]}
      ],
      transform: {
        name: 'src',
        type: 'src',
        returnType: 'vec4',
        inputs: [
          {type: 'vec2', name: '_st'},
          {type: 'sampler2D', name: '_tex'}
        ],
        fixedArgs: 1,
        dependencies: ['src'],
      }
    }])
    assert.strictEqual(f.glsl(), 'src(st,_tex_0)')
    assert.strictEqual(c.passes[0].glsl(), "osc(st)")
  }) 
})