import formatArguments from './format-arguments.js'
/**
 * @import GeneratorFactory from './generator-factory.js';
 * @import {Uniform, GlslTransformDataCallData, FormattedArg} from './types.js'
 */

// Add extra functionality to Array.prototype for generating sequences in time
import arrayUtils from './lib/array-utils.js'


/** 
 * @param {GlslTransformDataCallData[]} transforms
 * @param {GeneratorFactory} synth
 */
function generatePass(transforms, synth) {
    const newFunction = generateGlsl(transforms, '_hout')
    const globalFunctionNames = new Set();
    var glslFunctions = [...newFunction.dependencies.glslFunctions]
    var dependencies = [...newFunction.dependencies.globalFunctions];
    while(dependencies.length > 0) {
      const dependency = dependencies.shift();
      if(!globalFunctionNames.has(dependency)) {
        const globalFunction = synth.globalFunctions[dependency];
        if(globalFunction) {
          globalFunctionNames.add(dependency);
          dependencies = [...globalFunction.dependencies, ...dependencies]
          glslFunctions.push(globalFunction.glsl);
        } else {
          throw new Error("Missing global function " + dependency);        
        }
      }
    }
    glslFunctions.push(...newFunction.dependencies.glslFunctions)
    let uniforms = Object.values(Object.fromEntries(newFunction.dependencies.uniforms.map((uniform) => [uniform.name, uniform])));
    const fragColor = newFunction.glsl('st');
    const frag = `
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

  ${glslFunctions.map((glsl) => {
    return `
            ${glsl}
          `
  }).join('')}

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = ${fragColor};
  }
  `
    /** @type {Record<string,Uniform['value']>} */
    const uniforms2 = Object.fromEntries(uniforms.map((u) => [u.name, u.value]))
    return {
      frag,
      uniforms: uniforms2
    }
}

// converts a tree of javascript functions to a shader
/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {GeneratorFactory} synth
 **/
export default function (transforms, synth) {
  const pass = generatePass(transforms, synth);
  return [pass];
}

/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {string} prefix
*/
var generateGlsl = function(transforms, prefix) {
  const src = transforms[0];
  /** @type {GlslFunction} */
  var generator = new GlslFunction({...transformArgs(src, `${prefix}0`), name: src.name});
  for(var i = 1; i < transforms.length; i++) {
    generator = generator.applyTransform(transforms[i], `${prefix}${i}`);
  }
  return generator;
}

// function srcArgs(transform) {
//   return {name: transform.name, args: argStrings, dependencies: src.transform.dependencies}
// }
/** 
 * @param {GlslTransformDataCallData} transform
 * @param {string} prefix
*/
function transformArgs(transform, prefix) {
  var has_transform = false;
  // Accumulate uniforms to lazily add them to the output shader
  var dependencies = new GlslFunctionContext({
    globalFunctions: [...transform.transform.dependencies]
  });
  const inputs = formatArguments(transform);
  const argStrings = inputs.map((input, i) => {
    if (input.isUniform) {
      const name = `${prefix}_u${i}`
      dependencies.uniforms.push({name, value: input.value, type: input.type})
      return name;
    } else if(typeof input.value === 'object') {        
      has_transform = true;
      const newFunction = generateGlsl(input.value.transforms, `${prefix}_i${i}`)
      dependencies.add(newFunction.dependencies);
      return newFunction.glsl('st');
    } else {
      return input.value;
    }
  })
  return {
    args: argStrings,
    has_transform,
    dependencies,
  }    
}

class GlslFunctionContext {
  /** @type {string[]} */
  glslFunctions;
  /** @type {string[]} */
  globalFunctions;
  /** @type {Uniform[]} */
  uniforms;
  /**
   * 
   * @param {object} obj
   * @param {GlslFunctionContext['glslFunctions']=} obj.glslFunctions
   * @param {GlslFunctionContext['globalFunctions']=} obj.globalFunctions
   * @param {GlslFunctionContext['uniforms']=} obj.uniforms
   **/
  constructor({glslFunctions, globalFunctions, uniforms}) {
    this.glslFunctions = glslFunctions || [];
    this.globalFunctions = globalFunctions || [];
    this.uniforms = uniforms || [];
  }
  /** @param {GlslFunctionContext} other */
  add(other) {
    this.glslFunctions = other.glslFunctions.concat(this.glslFunctions)
    this.globalFunctions = other.globalFunctions.concat(this.globalFunctions)
    this.uniforms = other.uniforms.concat(this.uniforms)
  }
}

class GlslFunction {
  /** @type {string} */
  name;
  /** @type {string[]} */
  args;
  /** @type {{glsl: (position: string) => string}} */
  upstream;
  /** @type {GlslFunctionContext} */
  dependencies;
  /**
   * @param {object} obj
   * @param {GlslFunction['name']} obj.name 
   * @param {GlslFunction['args']} obj.args 
   * @param {GlslFunction['upstream']=} obj.upstream
   * @param {GlslFunction['dependencies']} obj.dependencies
   */
  constructor({name, args, upstream, dependencies}) {
    this.name = name;
    this.args = args;
    this.upstream = upstream || {glsl: (x) => x};
    this.dependencies = dependencies;
    console.log(JSON.stringify(this));
  }
  /** @param {string} position*/
  glsl(position) {
    return `${this.name}(${this.args.reduce((x,a)=>`${x},${a}`, this.upstream.glsl(position))})`
  }
  /**
   * @param {object} obj
   * @param {GlslTransformDataCallData} obj.transform
   * @param {string} obj.prefix
   */ 
  colorf({transform, prefix}) {
    //TODO: unify this with generator-factory 
    const {args, dependencies} = transformArgs(transform, prefix)
    const glargs_params = transform.transform.inputs.map((input) => `${input.type} ${input.name}`).join(', ')
    dependencies.add(this.dependencies);
    dependencies.glslFunctions.push(`
  ${transform.transform.returnType} ${prefix}_in(vec2 st) {
    return ${this.glsl('st')};
  }
        `,
        `
  ${transform.transform.returnType} ${prefix}_cf(${glargs_params}) {
    #define CF ${prefix}_in
    ${transform.transform.glsl}
    #undef CF
  }
        `);
    return new GlslFunction({
      name: `${prefix}_cf`, 
      args: args, 
      dependencies,
    })    
  }

  /**
   * @param {GlslTransformDataCallData} transform
   * @param {string} prefix
   */   
  applyTransform(transform, prefix) {
    // Lazily generate glsl function definition
    //this.addGlobalFunctions(transform.transform.dependencies)
    if(transform.transform.type == 'colorf') {
      return this.colorf({transform, prefix});
    }
    const name = transform.name;
    const {has_transform, args, dependencies} = transformArgs(transform, prefix)
    const inputType = transform.transform.inputs[0].type;
    var upstream;
    if(inputType == 'vec4') {
      upstream = this
    } else if(inputType == 'vec2') {
      //upstream = prev.upstream;
    } else {
      throw new Error(`Unexpected first input type ${inputType}`)
    }
    var newArgs = ({name, args, upstream, dependencies})
    dependencies.add(this.dependencies);
    if(has_transform) {
      dependencies.glslFunctions.push(`
        ${transform.transform.returnType} ${prefix}(vec2 st) {
          return ${new GlslFunction(newArgs).glsl('st')};
        }
      `
      )
      newArgs = {name: prefix, args:[], dependencies}
    }
    if(transform.transform.returnType === 'vec2') {
      return new GlslFunction({
        name: this.name,
        args: this.args,
        dependencies: newArgs.dependencies,
        upstream: {glsl: (st) => new GlslFunction(newArgs).glsl(st) }
      })
    } else {
      return new GlslFunction(newArgs);
    }  
  }
}
