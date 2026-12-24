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
  const unique = new UniqueNameGenerator();
  const newFunction = generateGlsl(transforms, unique)
  return [newFunction.toPass(synth)]
}

/** 
 * @param {GlslTransformDataCallData[]} transforms 
 * @param {UniqueNameGenerator} unique
*/
var generateGlsl = function(transforms, unique) {
  const src = transforms[0];
  /** @type {GlslChain} */
  var generator = new GlslChain({...transformArgs(src, unique), name: src.name});
  for(var i = 1; i < transforms.length; i++) {
    generator = generator.applyTransform(transforms[i], unique);
  }
  return generator;
}

// function srcArgs(transform) {
//   return {name: transform.name, args: argStrings, dependencies: src.transform.dependencies}
// }
/** 
 * @param {GlslTransformDataCallData} transform
 * @param {UniqueNameGenerator} unique
*/
function transformArgs(transform, unique) {
  var has_transform = false;
  // Accumulate uniforms to lazily add them to the output shader
  var dependencies = new GlslFunctionContext({
    globalFunctions: [...transform.transform.dependencies]
  });
  const inputs = formatArguments(transform);
  const argStrings = inputs.map((input, i) => {
    if (input.isUniform) {
      const name = unique.create(input.name)
      dependencies.uniforms.push({name, value: input.value, type: input.type})
      return name;
    } else if(typeof input.value === 'object') {        
      has_transform = true;
      const newFunction = generateGlsl(input.value.transforms, unique)
      dependencies.add(newFunction.dependencies);
      return newFunction.glsl();
    } else {
      return input.value;
    }
  })
  return {
    args: argStrings,
    has_transform,
    dependencies,
    returnType: transform.transform.returnType,
  }    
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
  constructor({glslFunctions, globalFunctions, uniforms}) {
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

  /**
   * @param {object} obj
   * @param {GlslFunction['name']} obj.name 
   * @param {string[]} obj.args 
   * @param {GlslChain['dependencies']} obj.dependencies
   */
  constructor({name, args, returnType, dependencies}) {
    this.stack = [new GlslFunction({name, args, returnType})];
    this.dependencies = dependencies;
  }
  /** 
   * @returns {string}
   **/
  glsl() {
    return this.stack.reduce((x,up)=>up.glsl(x),'st');
  }

  collapseFunction(unique) {
    /** @type {GlslFunction} */
    const last = this.stack[this.stack.length - 1];
    // already collapsed, do nothing
    if(last.argString == "") {
      this.stack.pop();
      return last;
    } else {
      const newName = unique.create(last.name);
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
   * @param {object} obj
   * @param {GlslTransformDataCallData} transform
   * @param {UniqueNameGenerator} unique
   */ 
  colorf(transform, unique) {
    //TODO: unify this with generator-factory 
    const {args, dependencies, has_transform, returnType} = transformArgs(transform, unique)
    this.dependencies.add(dependencies);
    const glargs_params = transform.transform.inputs.map((input) => `${input.type} ${input.name}`).join(', ')
    const in_function = this.collapseFunction(unique);
    const prefix = unique.create(transform.name);
    this.dependencies.glslFunctions.push(`
  ${transform.transform.returnType} ${prefix}(${glargs_params}) {
    #define CF ${in_function.name}
${transform.transform.glsl}
    #undef CF
  }`);
    return new GlslFunction({name: `${prefix}`, args: args, has_transform, returnType})
  }

  /**
   * @param {GlslTransformDataCallData} transform
   * @param {UniqueNameGenerator} unique
   */   
  applyTransform(transform, unique) {
    // Lazily generate glsl function definition
    //this.addGlobalFunctions(transform.transform.dependencies)
    var newFunction;
    if(transform.transform.type == 'colorf') {
      newFunction = this.colorf(transform, unique);
    } else {
      const name = transform.name;
      const {has_transform, args, dependencies, returnType} = transformArgs(transform, unique)
      this.dependencies.add(dependencies);
      newFunction = new GlslFunction({name, args, has_transform, returnType});
    }
  //   if(newFunction.has_transform) {
  //     const inputType = transform.transform.inputs[0].type;
  //     var glsl;
  //     if(inputType == 'vec4') {
  //       glsl = newFunction.glsl(this.glsl());
  //       this.stack = []
  //     } else if(inputType == 'vec2') {
  //       glsl = newFunction.glsl('st')
  //     } else {
  //       throw new Error(`Unexpected first input type ${inputType}`)
  //     }
  //     const prefix = unique.create(newFunction.name);
  //     this.dependencies.glslFunctions.push(`
  // ${transform.transform.returnType} ${prefix}(vec2 st) {
  //   return ${glsl};
  // }`
  //     )
  //     newFunction = new GlslFunction({name: prefix, args: []});
  //   }
    if(transform.transform.returnType === 'vec2') {
      // if the input to the stack reads st twice, need to turn that into it's own function
      const first = this.stack[0];
      if(first.has_transform) {
        const newName = unique.create(first.name);
        this.dependencies.glslFunctions.push(`
  ${first.returnType} ${newName}(vec2 st) {
    return ${first.glsl('st')};
  }`
        )
        this.stack.shift();
        this.stack.unshift(new GlslFunction({name: newName, args: [], returnType: first.returnType}))
      };
      this.stack.unshift(newFunction)
    } else {
      this.stack.push(newFunction);
    }
    return this;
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
