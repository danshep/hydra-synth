import formatArguments from './format-arguments.js'
/**
 * @import GeneratorFactory from './generator-factory.js';
 * @import {Uniform, GlslTransformDataCallData, GlslFunction, FormattedArg} from './types.js'
 */

// Add extra functionality to Array.prototype for generating sequences in time
import arrayUtils from './lib/array-utils.js'

class GlslCompiler {
  /** @type {Uniform[]} */
  uniforms;
  /** @type {GlslFunction[]} */
  glslFunctions;
  /** 
   * @param {GlslTransformDataCallData[]} transforms
   * @param {GeneratorFactory} synth
   */
  constructor(transforms, synth) {
    this.uniforms = [];
    this.glslFunctions = [];
    this.synth = synth;
    this.fragColor = this.generateGlsl(transforms, '_hout')('st')
  }
  uniqUniforms() {
    /** @type Record<string,Uniform> */
    let uniforms = {}
    this.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform )
    return Object.values(uniforms)
  }
  uniformValues() {
    let uniforms = {}
    this.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform.value )
    return uniforms;
  }
  output() {
    let uniforms = this.uniqUniforms()
    return `
  ${uniforms.map((uniform) => {
    let type = uniform.type
    switch (uniform.type) {
      case 'texture':
        type = 'sampler2D'
        break
    }
    return `
      uniform ${type} ${uniform.name};`
  }).join('')}
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  ${this.glslFunctions.map((transform) => {
    return `
            ${transform.glsl}
          `
  }).join('')}

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = ${this.fragColor};
  }
  `
  }

  /** @param {{name: string, glsl: string, dependencies?: string[]}} transform */
  addGlslFunction(transform) {
    if(!contains(transform, this.glslFunctions)) {
      if(transform.dependencies) {
        transform.dependencies.forEach((name) => {
          const dependency = this.synth.globalFunctions[name];
          if(dependency) { 
            this.addGlslFunction(dependency);
          } else {
            throw new Error("Missing dependency " + name);          
          }
        })
      }
      this.glslFunctions.push(transform);
    }
  }  
/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {string} prefix
*/
generateGlsl (transforms, prefix) {
  /** @type {(uv: string) => string} */
  var generator = (uv) => ''


  transforms.forEach((transform,i) => {
    // Accumulate uniforms to lazily add them to the output shader
    let inputs = formatArguments(transform, this.uniforms.length, this.synth)
    inputs.forEach((input) => {
      if (input.isUniform) this.uniforms.push(input)
    })

    // Lazily generate glsl function definition
    // TODO: grabbing the synth off the transform feels like a hack, we should have the synth in scope more directly than that
    this.addGlslFunction(transform.transform)

    generator = this.createTransformGenerator(generator, transform, inputs, `${prefix}${i}`);
  })

  return generator
}

  /** 
   * @param {(uv: string) => string} prev
   * @param {GlslTransformDataCallData} transform
   * @param {FormattedArg[]} inputs
   * @param {string} prefix
   **/
  createTransformGenerator(prev, transform, inputs, prefix) {
    var has_transform = false;
    const argString = inputs.map((input,i) => {
      if (input.isUniform) {
        return input.name
      } else if (input.value && input.value.transforms) {        
        // let ci = `${prefix}`
        // this.glslFunctions.push({name: ci, glsl: `
        //   vec4 ${ci}(vec2 st) {
        //     return ${this.generateGlsl(input.value.transforms, `${ci}_i${i}`)('c','st')}
        //     return c;
        //   }
        // `})
        // const prev2 = prev;
        // prev = (c, uv) => `
        //   vec4 ${ci}v = ${ci}(${uv});
        //   ${prev2(c, uv)}
        // `
        // return `${ci}v`
        has_transform = true;
        return this.generateGlsl(input.value.transforms, `${prefix}_i${i}`)('st')
      } else {
        return input.value;
      }
    }).reduce((p, x) => `${p},${x}`
    , '')

    /** @type {(uv: string) => string} */
    var generator = (uv) => {
      //var out = `${this.generateInputs(inputs)(`${c}${i}`,uv)}`
      //this.generateInputs(inputs, `${c}${i}`);

      if (transform.transform.type === 'src') {
        return `${transform.name}(${uv}${argString})`
      } else if (transform.transform.type === 'color') {
        return `${transform.name}(${prev(uv)}${argString})`
      } else if (transform.transform.type === 'coord') {
        return prev(`${transform.name}(${uv}${argString})`)
      } else if (transform.transform.type === 'combine') {
        // combining two generated shader strings (i.e. for blend, mult, add funtions)
        return `${transform.name}(${prev(uv)}${argString})`
      } else if (transform.transform.type === 'combineCoord') {
        // combining two generated shader strings (i.e. for modulate functions)
        return prev(`${transform.name}(${uv}${argString})`);
      }
      throw new Error(`Unknown transform ${transform.transform.type}`)
    }
    if(has_transform) {
      this.glslFunctions.push({name: prefix, glsl: `
        ${transform.transform.returnType} ${prefix}(vec2 st) {
          return ${generator('st')};
        }
      `})
      generator = (uv) => `${prefix}(${uv})`
    }
    return generator;
  }

/**
 * @param {string} v
 * @param {number} index 
 * @returns 
 */
generateInputName(v, index) {
   return `${v}_i${index}`
}
}

// converts a tree of javascript functions to a shader
/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {GeneratorFactory} synth
 **/
export default function (transforms, synth) {
  var shaderParams = new GlslCompiler(transforms, synth)
  return {
    frag: shaderParams.output(),
    uniforms: shaderParams.uniformValues(),
  }
}

// check whether array
function contains(object, arr) {
  for(var i = 0; i < arr.length; i++){
    if(object.name == arr[i].name) return true
  }
  return false
}



