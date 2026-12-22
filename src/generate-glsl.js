import formatArguments from './format-arguments.js'
/**
 * @import GeneratorFactory from './generator-factory.js';
 * @import {Uniform, GlslTransformDataCallData, GlslFunction, FormattedArg} from './types.js'
 */

// Add extra functionality to Array.prototype for generating sequences in time
import arrayUtils from './lib/array-utils.js'


class GlslCompiler {
  /** @type {GeneratorFactory} */
  synth;
  /** @type {GlslFragCompiler[]} */
  passes;
  /** 
   * @param {GlslTransformDataCallData[]} transforms
   * @param {GeneratorFactory} synth
   */  
  constructor(transforms, synth) {
    this.passes = [];
    this.synth = synth;
    this.createPass(transforms);
  }
  /**
   * @param {GlslTransformDataCallData[]} transforms
   */
  createPass(transforms) {
    const pass = new GlslFragCompiler(transforms, this);
    this.passes.push(pass);
  }
  outputPasses() {
    return this.passes.map((pass) => {
      return {
        frag: pass.output(),
        uniforms: pass.uniformValues(),
      }
    })
  }
}

class GlslFragCompiler {
  /** @type {Uniform[]} */
  uniforms;
  /** @type {Set<string>} */
  globalFunctionNames;
  /** @type {string[]} */
  glslFunctions;
  /** @type {GlslCompiler} */
  compiler;
  /** 
   * @param {GlslTransformDataCallData[]} transforms
   * @param {GlslCompiler} compiler
   */
  constructor(transforms, compiler) {
    this.uniforms = [];
    this.globalFunctionNames = new Set();
    this.glslFunctions = [];
    this.compiler = compiler;
    this.fragColor = this.generateGlsl(transforms, '_hout')
  }
  uniqUniforms() {
    /** @type Record<string,Uniform> */
    let uniforms = {}
    this.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform )
    return Object.values(uniforms)
  }
  uniformValues() {
    /** @type Record<string,Uniform['value']> */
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

  ${this.glslFunctions.map((glsl) => {
    return `
            ${glsl}
          `
  }).join('')}

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = ${this.fragColor};
  }
  `
  }

  /** @param {string[]} dependencies */
  addGlobalFunctions(dependencies) {
    dependencies.forEach((name) => {
      if(!this.globalFunctionNames.has(name)) {
        const globalFunction = this.compiler.synth.globalFunctions[name];
        if(globalFunction) {
          this.globalFunctionNames.add(name);
          this.addGlobalFunctions(globalFunction.dependencies);
          this.glslFunctions.push(globalFunction.glsl);
        } else {
          throw new Error("Missing global function " + name);        
        }
      }
    })
  }  
/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {string} prefix
*/
generateGlsl (transforms, prefix) {
  /** @type {GlslFunction} */
  var generator = undefined;

  transforms.forEach((transform,i) => {
    // Lazily generate glsl function definition
    this.addGlobalFunctions(transform.transform.dependencies)    

    generator = this.createTransformGenerator(generator, transform, `${prefix}${i}`);
  })

  return generator.glsl('st')
}

  /** 
   * @param {GlslFunction} prev
   * @param {GlslTransformDataCallData} transform
   * @param {string} prefix
   **/
  createTransformGenerator(prev, transform, prefix) {
    var has_transform = false;
    // Accumulate uniforms to lazily add them to the output shader
    const inputs = formatArguments(transform);
    const argStrings = inputs.map((input, i) => {
      if (input.isUniform) {
        const name = `${prefix}_u${i}`
        this.uniforms.push({name, value: input.value, type: input.type})
        return name;
      } else if(typeof input.value === 'object') {        
        has_transform = true;
        return this.generateGlsl(input.value.transforms, `${prefix}_i${i}`)
      } else {
        return input.value;
      }
    })

    var newFunction;
    if(transform.transform.type == 'colorf') {
        this.glslFunctions.push(`
  ${transform.transform.returnType} ${prefix}_in(vec2 st) {
    return ${prev.glsl('st')};
  }
        `)
      //TODO: unify this with generator-factory 
      const args = transform.transform.inputs.map((input) => `${input.type} ${input.name}`).join(', ')
      this.glslFunctions.push(`
  ${transform.transform.returnType} ${prefix}_cf(${args}) {
    #define CF ${prefix}_in
    ${transform.transform.glsl}
    #undef CF
  }
        `)
      newFunction = new GlslFunction({name: `${prefix}_cf`, args: argStrings})
    } else if(transform.transform.type == 'src') {
      newFunction = new GlslFunction({name: transform.name, args: argStrings, dependencies: transform.transform.dependencies});
    } else {
      const inputType = transform.transform.inputs[0].type;
      var upstream;
      if(inputType == 'vec4') {
        upstream = prev;
      } else if(inputType == 'vec2') {
        //upstream = prev.upstream;
      } else {
        throw new Error(`Unexpected first input type ${inputType}`)
      }
      newFunction = new GlslFunction({name: transform.name,args: argStrings,upstream})
    }
    if(has_transform) {
      this.glslFunctions.push(`
        ${transform.transform.returnType} ${prefix}(vec2 st) {
          return ${newFunction.glsl('st')};
        }
      `)
      newFunction = new GlslFunction({name: prefix, args:[]})
    }
    if(transform.transform.returnType === 'vec2') {
      return {glsl: (st) => prev.glsl(newFunction.glsl(st))};
    } else {
      return newFunction;
    }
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
 * @returns {{frag: string, uniforms: object}[]}
 **/
export default function (transforms, synth) {
  var shaderParams = new GlslCompiler(transforms, synth)
  return shaderParams.outputPasses();
}

class GlslFunction {
  /** @type {string} */
  name;
  /** @type {string[]} */
  args;
  /** @type {{glsl: (position: string) => string}} */
  upstream;
  /** @type {string[]} */
  glslFunctions;
  /** @type {string[]} */
  dependencies;    
  /**
   * @param {object} obj
   * @param {GlslFunction['name']} obj.name 
   * @param {GlslFunction['args']} obj.args 
   * @param {GlslFunction['upstream']=} obj.upstream
   * @param {GlslFunction['glslFunctions']=} obj.glslFunctions
   * @param {GlslFunction['dependencies']=} obj.dependencies
   */
  constructor({name, args, upstream, glslFunctions, dependencies}) {
    console.log(name, args, upstream?.toString());
    this.name = name;
    this.args = args;
    this.upstream = upstream || {glsl: (x) => x};
    this.glslFunctions = glslFunctions || [];
    this.dependencies = dependencies || [];
  }
  /** @param {string} position*/
  glsl(position) {
    return `${this.name}(${this.args.reduce((x,a)=>`${x},${a}`, this.upstream.glsl(position))})`
  }
}


