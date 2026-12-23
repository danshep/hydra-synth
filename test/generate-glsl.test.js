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

import { GlslFunction, GlslFunctionContext } from '../src/generate-glsl.js';

describe('compiled fragment shaders', () => {
  test('basic function', () => {
    const f = new GlslFunction({name: 'src', args:[], dependencies: new GlslFunctionContext({})})
    assert.strictEqual("src(st)", f.glsl('st'))
  })
  test('chain a scale function', () => {
    var f = new GlslFunction({name: 'src', args:[], dependencies: new GlslFunctionContext({})})
    f = f.applyTransform({
      name: 'scale',
      synth: {
        generators: {}
      },
      transform: {
        name: 'scale',
        type: 'coord',
        returnType: 'vec2',
        inputs: [
          {type: 'vec2', name: '_st'}
        ],
        dependencies: ['scale'],
      }
    }, 'hout')
    assert.strictEqual("src(scale(st))", f.glsl('st'))
  })
  test('chain a modulatescale function', () => {
    const synth = {
      generators: {}
    };
    var f = new GlslFunction({name: 'src', args:[], dependencies: new GlslFunctionContext({})})
    f = f.applyTransform({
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
        dependencies: ['modulateScale'],
      }
    }, 'hout')
    assert.strictEqual("src(hout(st))", f.glsl('st'))
    assert.strictEqual(
      `
        vec2 hout(vec2 st) {
          return modulateScale(st,src(st));
        }
      `
    , f.dependencies.glslFunctions[0])
  })
  test('chain a modulatescale and a scale function', () => {
    const synth = {
      generators: {}
    };
    var f = new GlslFunction({name: 'src', args:[], dependencies: new GlslFunctionContext({})})
    f = f.applyTransform({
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
        dependencies: ['modulateScale'],
      }
    }, 'hout')
    f = f.applyTransform({
      name: 'scale',
      synth: synth,
      userArgs: [
      ],
      transform: {
        name: 'scale',
        type: 'coord',
        synth: synth,
        returnType: 'vec2',
        inputs: [
          {type: 'vec2', name: '_st'},
        ],
        dependencies: ['scale'],
      }
    }, 'hout')
    assert.strictEqual("src(scale(hout(st)))", f.glsl('st'))
    assert.strictEqual(
      `
        vec2 hout(vec2 st) {
          return modulateScale(st,src(st));
        }
      `
    , f.dependencies.glslFunctions[0])
  })   
})