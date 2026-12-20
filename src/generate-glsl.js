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
    this.fragColor = this.generateGlsl(transforms)('c', 'st')
  }
  uniqUniforms() {
    /** @type Record<string,Uniform> */
    let uniforms = {}
    this.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform )
    return Object.values(uniforms)
  }
  uniformValues() {
    return this.uniqUniforms().map((u)=>u.value);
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

    ${this.fragColor}
    gl_FragColor = c;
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
/** @param {GlslTransformDataCallData[]} transforms */
generateGlsl (transforms) {
  /** @type {(c: string, uv: string) => string} */
  var generator = (c, uv) => ''



  transforms.forEach((transform,i) => {
    // Accumulate uniforms to lazily add them to the output shader
    let inputs = formatArguments(transform, this.uniforms.length, this.synth)
    inputs.forEach((input) => {
      if (input.isUniform) this.uniforms.push(input)
    })

    // Lazily generate glsl function definition
    // TODO: grabbing the synth off the transform feels like a hack, we should have the synth in scope more directly than that
    this.addGlslFunction(transform.transform)

    var prev = generator

    if (transform.transform.type === 'src') {
      generator = (c, uv) =>
        `${this.generateInputs(inputs)(`${c}${i}`,uv)}
         vec4 ${c} = ${this.shaderString(`${c}${i}`, uv, transform.name, inputs)};`
    } else if (transform.transform.type === 'color') {
      generator = (c, uv) =>
        `${this.generateInputs(inputs)(`${c}${i}`,uv)}
         ${prev(c,uv)}
         ${c} = ${this.shaderString(`${c}${i}`, `${c}`, transform.name, inputs)};`
    } else if (transform.transform.type === 'coord') {
      generator = (c, uv) =>
        `${this.generateInputs(inputs)(`${c}${i}`,uv)}
         ${uv} = ${this.shaderString(`${c}${i}`, `${uv}`, transform.name, inputs)};
         ${prev(c, uv)}`
    } else if (transform.transform.type === 'combine') {
      generator = (c,uv) =>
        // combining two generated shader strings (i.e. for blend, mult, add funtions)
        `${this.generateInputs(inputs)(`${c}${i}`,uv)}
         ${prev(c,uv)}
         ${c} = ${this.shaderString(`${c}${i}`, `${c}`, transform.name, inputs)};`
    } else if (transform.transform.type === 'combineCoord') {
      // combining two generated shader strings (i.e. for modulate functions)
      generator = (c,uv) =>
        `${this.generateInputs(inputs)(`${c}${i}`,uv)}
         ${uv} = ${this.shaderString(`${c}${i}`, `${uv}`, transform.name, inputs)};
         ${prev(c,uv)}`
    }
  })

  return generator
}  

/**
 * @param {string} v
 * @param {number} index 
 * @returns 
 */
generateInputName(v, index) {
   return `${v}_i${index}`
}

/**
 * @param {FormattedArg[]} inputs 
 */
generateInputs(inputs) {
  /** @type {(c: string,uv :string) => string} */
  let generator = (c,uv) => ''
  var prev = generator
  inputs.forEach((input,i) => {
    if (input.value.transforms) {
      prev = generator
      generator = (c, uv) => {
        let ci =  this.generateInputName(c, i)
        let uvi = this.generateInputName(`${uv}_${c}`, i)
        return `vec2 ${uvi} = ${uv};${prev(c,uv)}
         ${this.generateGlsl(input.value.transforms)(ci,uvi)}`
      }
    }
  })

  return generator
}

// assembles a shader string containing the arguments and the function name, i.e. 'osc(uv, frequency)'
/**
 * @param {string} c 
 * @param {string} uv 
 * @param {string} method 
 * @param {FormattedArg[]} inputs 
 * @returns 
 */
shaderString (c, uv, method, inputs) {
  const str = inputs.map((input, i) => {
    if (input.isUniform) {
      return input.name
    } else if (input.value && input.value.transforms) {
      // this by definition needs to be a generator
      // use the variable created for generator inputs in `generateInputs`
      return this.generateInputName(c, i)
    }
    return input.value
  }).reduce((p, c) => `${p}, ${c}`, '')

  return `${method}(${uv}${str})`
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

// merge two arrays and remove duplicates
function mergeArrays (a, b) {
  return a.concat(b.filter(function (item) {
    return a.indexOf(item) < 0;
  }))
}

// check whether array
function contains(object, arr) {
  for(var i = 0; i < arr.length; i++){
    if(object.name == arr[i].name) return true
  }
  return false
}



