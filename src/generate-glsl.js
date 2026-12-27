import formatArguments from './format-arguments.js'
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

export class GlslFunctionContext {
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
      const inputs = formatArguments(transform);
      const returnType = transform.transform.returnType;
      const args = inputs.map((input) => {
        if (input.isUniform) {
          const name = this.unique(input.name)
          dependencies.uniforms.push({name, value: input.value, type: input.type})
          return name;
        } else if(typeof input.value === 'object') {        
          has_transform = true;
          const newFunction = this.processTransforms(input.value.transforms);
          dependencies.add(newFunction.dependencies);
          return newFunction.glsl();
        } else {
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
        // save the current chain to the passes, start a new chain at this point.        
        const texname = this.unique('_tex'); //transform.transform.inputs[1].name);
        const pass_index = this.passes.length;
        dependencies.uniforms.push({name: texname, type: 'sampler2D', value: (context, props, batchId) => props.intermediateFbos[pass_index]})
        args.unshift(texname);
        this.passes.push(chain);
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
    if(last.argString == "") {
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
      const first = this.stack[0];
      if(first.has_transform) {
        const newName = this.compiler.unique(first.name);
        this.dependencies.glslFunctions.push(`
  ${first.returnType} ${newName}(vec2 st) {
    return ${first.glsl('st')};
  }`
        )
        this.stack.shift();
        this.stack.unshift(new GlslFunction({name: newName, args: [], returnType: first.returnType}))
      } else if(this.stack.some((x) => x.has_transform)) {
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
    /** @type {Record<string,Uniform['value']>} */
    const uniforms2 = Object.fromEntries(uniforms.map((u) => [u.name, u.value]))
    return {
      frag,
      uniforms: uniforms2
    }
  }
}
