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
  const newFunction = new GlslChain(transforms)
  return [newFunction.toPass(synth)]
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
    this.globalFunctions.unshift(...other.globalFunctions)
    this.uniforms.push(...other.uniforms)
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

export class UniqueNameGenerator {
  /** @type {Map<string,number>}*/
  counters;

  constructor() {    
    this.counters = new Map()
  }
  /** 
   * @param {string} name 
   * @returns {string}
   **/
  create(name) {
    var counter = this.counters.get(name) || 0
    const uniqueName = `${name}_${counter}`
    this.counters.set(name, counter + 1);
    return uniqueName;
  }
}

export class GlslChain {
  /** @type {GlslFunction[]} */
  stack;
  /** @type {GlslFunctionContext} */
  dependencies;
  /** @type {UniqueNameGenerator} */
  unique;

  /**
   * @param {GlslTransformDataCallData[]} transforms
   * @param {UniqueNameGenerator=} unique
   */
  constructor(transforms, unique) {
    this.unique = unique || new UniqueNameGenerator();
    this.dependencies = new GlslFunctionContext();
    this.stack = [];
    transforms.forEach((transform)=>this.applyTransform(transform));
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
      const newName = this.unique.create(last.name);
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
   * @param {GlslTransformDataCallData} transform
   */   
  applyTransform(transform) {
    // Lazily generate glsl function definition
    //this.addGlobalFunctions(transform.transform.dependencies)
    var glslFunction = this.parseTransform(transform)
    if(transform.transform.returnType === 'vec2') {
      // if the input to the stack reads st twice, need to turn that into it's own function
      const first = this.stack[0];
      if(first.has_transform) {
        const newName = this.unique.create(first.name);
        this.dependencies.glslFunctions.push(`
  ${first.returnType} ${newName}(vec2 st) {
    return ${first.glsl('st')};
  }`
        )
        this.stack.shift();
        this.stack.unshift(new GlslFunction({name: newName, args: [], returnType: first.returnType}))
      };
      this.stack.unshift(glslFunction)
    } else {
      this.stack.push(glslFunction);
    }
    return this;
  }

  // function srcArgs(transform) {
  //   return {name: transform.name, args: argStrings, dependencies: src.transform.dependencies}
  // }
  /** 
   * @param {GlslTransformDataCallData} transform
  */
  parseTransform(transform) {
    var has_transform = false;
    // Accumulate uniforms to lazily add them to the output shader
    // var dependencies = new GlslFunctionContext({
    //   globalFunctions: [...transform.transform.dependencies]
    // });
    this.dependencies.globalFunctions.unshift(...transform.transform.dependencies);
    const inputs = formatArguments(transform);
    const returnType = transform.transform.returnType;
    const args = inputs.map((input) => {
      if (input.isUniform) {
        const name = this.unique.create(input.name)
        this.dependencies.uniforms.push({name, value: input.value, type: input.type})
        return name;
      } else if(typeof input.value === 'object') {        
        has_transform = true;
        const newFunction = new GlslChain(input.value.transforms, this.unique)
        this.dependencies.add(newFunction.dependencies);
        return newFunction.glsl();
      } else {
        return input.value;
      }
    })
    var name = transform.name;
    if(transform.transform.type == 'colorf') {
      //TODO: unify this with generator-factory
      name = this.unique.create(name);
      const glargs_params = transform.transform.inputs.map((input) => `${input.type} ${input.name}`).join(', ')
      const in_function = this.collapseFunction();
      this.dependencies.glslFunctions.push(`
  ${returnType} ${name}(${glargs_params}) {
    #define CF ${in_function.name}
${transform.transform.glsl}
    #undef CF
  }`);
    }
    return new GlslFunction({
      name, 
      returnType,
      args, 
      has_transform
    })
  }  

  /**
   * @param {GeneratorFactory} synth 
   * @returns 
   */
  toPass(synth) {
    const globalFunctionNames = new Set();
    var glslFunctions = []
    var dependencies = [...this.dependencies.globalFunctions];
    while(dependencies.length > 0) {
      const dependency = dependencies.shift();
      if(!globalFunctionNames.has(dependency)) {
        const globalFunction = synth.globalFunctions[dependency];
        if(globalFunction) {
          globalFunctionNames.add(dependency);
          dependencies.unshift(...globalFunction.dependencies)
          glslFunctions.unshift(globalFunction.glsl);
        } else {
          throw new Error("Missing global function " + dependency);        
        }
      }
    }
    glslFunctions.push(...this.dependencies.glslFunctions)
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
