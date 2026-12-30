/**
 * @import GeneratorFactory from './generator-factory.js';
 * @import {Uniform, GlslTransformDataCallData, FormattedArg} from './types.js'
 */

// Add extra functionality to Array.prototype for generating sequences in time
import arrayUtils from './lib/array-utils.js'

// converts a tree of javascript functions to a shader
/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {GeneratorFactory} synth
 **/
export default function (transforms, synth) {
  const compiler = new GlslFragGenerator();
  const finalChain = compiler.processTransforms(transforms);
  compiler.passes.push(finalChain);
  return compiler.passes.map((pass) => pass.toPass(synth))
}

/** 
 * @param {number} num
 * @return {string}
 **/
const ensure_decimal_dot = (num) => {
  var str = num.toString()
  if (str.indexOf('.') < 0) {
    str += '.'
  }
  return str;
}

export class GlslFunctionContext {
  /** @type {string[]} */
  glslFunctions;
  /** @type {string[]} */
  globalFunctions;
  /** @type {Uniform<?>[]} */
  uniforms;
  /**
   * 
   * @param {object} obj
   * @param {GlslFunctionContext['glslFunctions']=} obj.glslFunctions
   * @param {GlslFunctionContext['globalFunctions']=} obj.globalFunctions
   * @param {GlslFunctionContext['uniforms']=} obj.uniforms
   **/
  constructor({glslFunctions, globalFunctions, uniforms}={}) {
    this.glslFunctions = glslFunctions || [];
    this.globalFunctions = globalFunctions || [];
    this.uniforms = uniforms || [];
  }
  /** @param {GlslFunctionContext} other */
  add(other) {
    this.glslFunctions.push(...other.glslFunctions)
    this.globalFunctions.push(...other.globalFunctions)
    this.uniforms.push(...other.uniforms)
  }
  /**
   * @param {GeneratorFactory} synth 
   */
  resolveFunctions(synth) {
    const globalFunctionNames = new Set();
    /** @type {string[]} */
    var glslFunctions = []
    /** @type {(names: string[]) => void} */
    const resolveDependencies = function(names) {
      names.forEach((name) => {
        if(globalFunctionNames.has(name)) return;
        const globalFunction = synth.globalFunctions[name];
        if(!globalFunction) throw new Error("Missing global function " + name);
        globalFunctionNames.add(name);
        resolveDependencies(globalFunction.dependencies);
        glslFunctions.push(globalFunction.glsl);
      })
    }
    resolveDependencies(this.globalFunctions);
    return glslFunctions.concat(this.glslFunctions);
  }
}

export class GlslFunction {
  /** @type {string} */
  name;
  /** @type {string} */
  argString;
  /** @type {boolean} */
  has_transform;
  /** @type {string} */
  returnType;
  /**
   * @param {object} obj
   * @param {GlslFunction['name']} obj.name 
   * @param {string[]} obj.args 
   * @param {GlslFunction['returnType']} obj.returnType
   * @param {GlslFunction['has_transform']=} obj.has_transform
   */
  constructor({name, args, returnType, has_transform=false}) {
    this.name = name;
    this.argString = args.reduce((x,a)=>`${x},${a}`,'');
    this.has_transform = has_transform;
    this.returnType = returnType;
  }
  /** @param {string} upstream */
  glsl(upstream) {
    return `${this.name}(${upstream}${this.argString})`
  }
}

export class GlslFragGenerator {
  /** @type {Map<string,number>}*/
  counters;
  /** @type {GlslChain[]} */
  passes;

  constructor() {    
    this.counters = new Map()
    this.passes = []
  }
  /** 
   * @param {string} name 
   * @returns {string}
   **/
  unique(name) {
    return `${name}_${this.index(name)}`    
  }
  /** 
   * @param {string} name 
   * @returns {number}
   **/  
  index(name) {
    var counter = this.counters.get(name) || 0
    this.counters.set(name, counter + 1);
    return counter;
  }

  // function srcArgs(transform) {
  //   return {name: transform.name, args: argStrings, dependencies: src.transform.dependencies}
  // }
  /** 
   * @param {GlslTransformDataCallData[]} transforms
  */
  processTransforms(transforms) {
    var chain = new GlslChain(this);
    transforms.forEach((transform)=> {
      var has_transform = false;
      // Accumulate uniforms to lazily add them to the output shader
      var dependencies = new GlslFunctionContext({
        globalFunctions: [...transform.transform.dependencies]
      });
      dependencies.globalFunctions.unshift(...transform.transform.dependencies);
      const inputs = this.formatArguments(transform);
      const returnType = transform.transform.returnType;
      const args = inputs.map((input) => {
        if (input.isUniform) {
          dependencies.uniforms.push(input)
          return input.name;
        } else if(typeof input.value === 'object') {        
          has_transform = true;
          const newFunction = input.value;
          dependencies.add(newFunction.dependencies);
          return newFunction.glsl();
        } else {
          if(input.value.match(/st/)) {
            has_transform = true;
          }
          return input.value;
        }
      })
      var name = transform.name;
      if(transform.transform.type == 'colorf') {
        //compact the current chain into a function that accepts only (st), then expose
        //that function as the macro 'CF'
        //TODO: unify this with generator-factory
        name = this.unique(name);
        const glargs_params = transform.transform.inputs.map((input) => `${input.type} ${input.name}`).join(', ')
        const in_function = chain.collapseFunction();
        dependencies.glslFunctions.push(`
  ${returnType} ${name}(${glargs_params}) {
    #define CF ${in_function.name}
${transform.transform.glsl}
    #undef CF
  }`);
      } else if(transform.transform.type == 'renderpass') {
        const texname = this.unique('_tex');
        const uniform_value = this.pushPass(chain);
        dependencies.uniforms.push({name: texname, type: 'sampler2D', value: uniform_value})
        args.unshift(texname);
        chain = new GlslChain(this);
      }
      chain.dependencies.add(dependencies);
      chain.applyGlslFunction(new GlslFunction({
        name, 
        returnType,
        args, 
        has_transform
      }))
    });
    return chain;
  }

  /**
   * @param {GlslChain} chain 
   * @returns {Uniform<?>['value']}
   */
  pushPass(chain) {
    // save the current chain to the passes, start a new chain at this point.        
    const pass_index = this.passes.length;
    this.passes.push(chain);
    return (context, props, batchId) => props.intermediateFbos[pass_index];
  }

  /** @type {import('./types.js').FormatArguments} */
  formatArguments(transform) {
    const defaultArgs = transform.transform.inputs.slice(transform.transform.fixedArgs)
    const userArgs = transform.userArgs
    return defaultArgs.map((input, index) => {
      var value = userArgs.length > index ? userArgs[index] : input.default;

      if (typeof value === 'function' && value.isHydraFunction) {
        const name = value.hydraFunctionName
        throw new Error(`${transform.name}() received the hydra function ${name} without parentheses for argument "${input.name}" - did you mean ${name}()?`)
      }

      if (input.type === 'vec4') {
        if (!(value.transforms || value.getTexture)) {
          throw new Error("Arguments must be a texture or GlslSource")
        }
      }

      if (input.type === 'float') {
        if (typeof value === 'function') {
          const passedFunction = value;
          return {
            name: this.unique(input.name),
            type: input.type, 
            isUniform: true, 
            value: (context, props, _batchId) => {
              try {
                const val = passedFunction(props)
                if (typeof val === 'number') {
                  return val
                } else {
                  console.warn('function does not return a number', passedFunction)
                }
                return input.default
              } catch (e) {
                console.warn('ERROR', e)
                return input.default
              }
            }
          }
        } else if (value.constructor === Array) {
          const arrayValue = value;
          return {
            name: this.unique(input.name),
            type: input.type, 
            isUniform: true, 
            value: (context, props, _batchId) => arrayUtils.getValue(arrayValue)(props)
          }
        } else if (typeof value === 'number') {
          return {
            name: input.name,
            type: input.type, 
            isUniform: false, 
            value:  ensure_decimal_dot(value)
          }
        // } else {
        //   throw new Error("${transform.name}() expected to receive a number")
        }
      } else if (input.type.startsWith('vec')) {
        if(typeof value === 'object') {
          if (Array.isArray(value)) {
            return {
              name: input.name,
              type: input.type,
              isUniform: false, 
              value: `${input.type}(${value.map(ensure_decimal_dot).join(', ')})` 
            }
          } else if(input.type === 'vec4') {
            var chain;
            if( 'getTexture' in value) {
              chain = new GlslChain(this);
              const uniform = {
                name: this.unique('tex'), 
                type: 'sampler2D',
                isUniform: true, 
                value: () => (value.getTexture())
              }
              chain.applyGlslFunction(new GlslFunction({name: 'src', returnType: 'vec4', args: [uniform.name]}))
              chain.dependencies.globalFunctions.push('src');
              chain.dependencies.uniforms.push(uniform);
            } else {              
              chain = this.processTransforms(value.transforms);
            }
            if(chain) {           
              return {
                name: input.name,
                type: input.type,
                isUniform: false,
                value: chain,
              };
            }
          }
        }
        throw new Error(`${transform.name}() expected to receive a vec, texture or transform`)
      } else if (input.type === 'sampler2D') {
        // typedArg.tex = typedArg.value
        if('getTexture' in value) {
          return {
            name: this.unique(input.name), 
            type: input.type,
            isUniform: true, 
            value: () => (value.getTexture())
          }
        } else if('transforms' in value) {
          const chain = this.processTransforms(value.transforms);
          const uniformvalue = this.pushPass(chain);
          return {
            name: this.unique(input.name),
            type: input.type,
            isUniform: true,
            value: uniformvalue,            
          }
        }
      }
      //throw new Error(`${transform.name}() expects unknown argument type ${input.type}`)
      return {
        name: input.name,
        type: input.type,
        isUniform: false,
        value: value
      };
    })
  }
}

export class GlslChain {
  /** @type {GlslFunction[]} */
  stack;
  /** @type {GlslFunctionContext} */
  dependencies;
  /** @type {GlslFragGenerator} */
  compiler;

  /**
   * @param {GlslFragGenerator=} compiler
   */
  constructor(compiler) {
    this.compiler = compiler || new GlslFragGenerator();
    this.dependencies = new GlslFunctionContext();
    this.stack = [];
  }
  /** 
   * @returns {string}
   **/
  glsl() {
    return this.stack.reduce((x,up)=>up.glsl(x),'st');
  }

  collapseFunction() {
    /** @type {GlslFunction} */
    const last = this.stack[this.stack.length - 1];
    // already collapsed, do nothing
    if(this.stack.length == 1 && last.argString == "") {
      this.stack.pop();
      return last;
    } else {
      const newName = this.compiler.unique(last.name);
      this.dependencies.glslFunctions.push(`
  vec4 ${newName}(vec2 st) {
    return ${this.glsl()};
  }`
      )
      this.stack = [];
      return new GlslFunction({name: newName, args: [], returnType: 'vec4'})
    }
  }

  /**
   * @param {GlslFunction} glslFunction
   */   
  applyGlslFunction(glslFunction) {
    // Lazily generate glsl function definition
    //this.addGlobalFunctions(transform.transform.dependencies)
    if(glslFunction.returnType === 'vec2') {
      // if anything in the stack reads st twice, need to turn that into it's own function
      if(this.stack.some((x) => x.has_transform)) {
        const collapse = this.collapseFunction();
        this.stack.push(collapse);
      }
      this.stack.unshift(glslFunction)
    } else {
      this.stack.push(glslFunction);
    }
    return this;
  }

  /**
   * @param {GeneratorFactory} synth 
   * @returns 
   */
  toPass(synth) {
    const glslFunctions = this.dependencies.resolveFunctions(synth);
    let uniforms = Object.values(Object.fromEntries(this.dependencies.uniforms.map((uniform) => [uniform.name, uniform])));
    const fragColor = this.glsl();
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

${glslFunctions.join('\n')}

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = ${fragColor};
  }`
    /** @type {Record<string,Uniform<?>['value']>} */
    const uniforms2 = Object.fromEntries(uniforms.map((u) => [u.name, u.value]))
    return {
      frag,
      uniforms: uniforms2
    }
  }
}
