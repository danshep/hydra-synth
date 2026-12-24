import GlslSource from './glsl-source.js'
import glslFunctions from './glsl/glsl-functions.js'
import utilityFunctions from './glsl/utility-functions.js'

/** 
 * @import {SetFunctionArg, GlslTransform, GeneratorFactoryArgs, GlslSourceGenerator, GlslTransformFunction, InputType} from './types.js'
 * @import Output from './output.js'
 */
class GeneratorFactory {
  /** @type {Output} defaultOutput */
  defaultOutput;
  /** @type {any} */
  defaultUniforms;
  /** @type {(obj: {type: 'add'|'remove', synth: GeneratorFactory, method: any}) => void} */
  changeListener;
  /** @type {SetFunctionArg[]} */
  extendTransforms;
  /** @type {Record<string,{name: string, glsl: string, dependencies: string[]}>} */
  globalFunctions;
  /** @type {Record<string,GlslSourceGenerator>} */
  generators;
  /** @type {!typeof GlslSource} */
  // @ts-expect-error initialized by init() rather than constructor
  sourceClass;

  /** 
   * @param {GeneratorFactoryArgs} param
   */
  constructor ({defaultOutput, defaultUniforms, extendTransforms, changeListener}) {
    this.defaultOutput = defaultOutput
    this.defaultUniforms = defaultUniforms
    this.changeListener = changeListener || (() => {})
    if (Array.isArray(extendTransforms)) {
      this.extendTransforms = extendTransforms;
    } else if (typeof extendTransforms === 'object' && extendTransforms.type) {
      this.extendTransforms = [extendTransforms];
    } else {
      this.extendTransforms = []
    }
    this.generators = {}
    this.globalFunctions = {}
    this.init()
  }
  init () {
    var functions = utilityFunctions().concat(glslFunctions());
    this.globalFunctions = {}
    this.generators = Object.entries(this.generators).reduce((prev, [method, transform]) => {
      this.changeListener({type: 'remove', synth: this, method})
      return prev
    }, {})

    this.sourceClass = (() => {
      return class extends GlslSource {
      }
    })()

    // add user definied transforms
    if (Array.isArray(this.extendTransforms)) {
      functions = functions.concat(this.extendTransforms)
    } else if (typeof this.extendTransforms === 'object' && this.extendTransforms.type) {
      functions.push(this.extendTransforms)
    }

    return functions.map((transform) => this.setFunction(transform))
  }

  /**
   * @param {string} method 
   * @param {GlslTransform} transform 
   */
  _addMethod (method, transform) {
    // we just chuck util functions straight in - we expect their glsl to be the full function,
    // not just the content of the function.
    if (transform.type === 'util') return;

    const transform_args = {name: method, transform: transform, synth: this};
    if (transform.type === 'src') {
      /** @type GlslSourceGenerator */
      const func = (...args) => new this.sourceClass({
        ...transform_args,
        userArgs: args,
        defaultOutput: this.defaultOutput,
        defaultUniforms: this.defaultUniforms,
      })
      markAsHydraFunction(func, method)
      this.generators[method] = func
      this.changeListener({type: 'add', synth: this, method})
      return func
    } else {
      /** @type GlslTransformFunction */
      const func = this.sourceClass.prototype[method] = function (...args) {
        this.transforms.push({...transform_args, userArgs: args})
        return this
      }
      markAsHydraFunction(func, method)
    }
    return undefined
  }
  /** @param {SetFunctionArg} obj **/
  setFunction(obj) {
    var dependencies = obj.dependencies || extractDependencies(obj.glsl)
    if(obj.type == 'util') {
      this.globalFunctions[obj.name] = {...obj, dependencies: dependencies}
    } else {
      let t = typeLookup[obj.type]
      if(t) {
        let inputs = [...t.args, ...(obj.inputs ||[])]
        let args = inputs.map((input) => `${input.type} ${input.name}`).join(', ')
        // console.log('args are ', args)

        if(obj.type != 'colorf') {
          this.globalFunctions[obj.name] = {
            name: obj.name,
            dependencies: dependencies,
            glsl: `
  ${t.returnType} ${obj.name}(${args}) {
${obj.glsl}
  }`
          }
          dependencies = [obj.name]
        }
        
        var processedGlsl = {...obj,
          inputs: inputs, 
          returnType: t.returnType,
          fixedArgs: t.fixedArgs || 1,
          dependencies: dependencies          
        }
        this._addMethod(obj.name, processedGlsl)
      } else {
        console.warn(`type ${obj.type} not recognized`, obj, typeLookup)
      }
    }
  }
}

// tags generators and transform methods so that format-arguments.js can
// detect when one is passed as an argument without being called (issue #150)
/**
 * @param {Function & {isHydraFunction?: boolean, hydraFunctionName?: string}} func 
 * @param {string} name 
 */
function markAsHydraFunction (func, name) {
  func.isHydraFunction = true
  func.hydraFunctionName = name
}

/** @satisfies {Record<string,{returnType: string, args: InputType[], fixedArgs?: number, usesUniqueName?: boolean}>} */
const typeLookup = {
  'src': {
    returnType: 'vec4',
    args: [{ type: 'vec2', name: '_st' }]
  },
  'coord': {
    returnType: 'vec2',
    args: [{ type: 'vec2', name: '_st'}]
  },
  'color': {
    returnType: 'vec4',
    args: [{ type: 'vec4', name: '_c0'}]
  },
  'colorf': {
    returnType: 'vec4',
    args: [{ type: 'vec2', name: '_st'}]
  },  
  'combine': {
    returnType: 'vec4',
    args: [
      { type: 'vec4', name: '_c0'},
      { type: 'vec4', name: '_c1'}
    ]
  },
  'combineCoord': {
    returnType: 'vec2',
    args: [
      { type: 'vec2', name: '_st'},
      { type: 'vec4', name: '_c0'},
    ]
  },
  // 'renderpass': {
  //   returnType: 'vec4',
  //   args: [
  //     { type: 'vec2', name: '_st'},
  //     { type: 'sampler2D', name: '_tex'},
  //   ],
  //   fixedArgs: 2,
  // }
}
// expects glsl of format
// {
//   name: 'osc', // name that will be used to access function as well as within glsl
//   type: 'src', // can be src: vec4(vec2 _st), coord: vec2(vec2 _st), color: vec4(vec4 _c0), combine: vec4(vec4 _c0, vec4 _c1), combineCoord: vec2(vec2 _st, vec4 _c0)
//   inputs: [
//     {
//       name: 'freq',
//       type: 'float', // 'float'   //, 'texture', 'vec4'
//       default: 0.2
//     },
//     {
//           name: 'sync',
//           type: 'float',
//           default: 0.1
//         },
//         {
//           name: 'offset',
//           type: 'float',
//           default: 0.0
//         }
//   ],
   //  glsl: `
   //    vec2 st = _st;
   //    float r = sin((st.x-offset*2/freq+time*sync)*freq)*0.5  + 0.5;
   //    float g = sin((st.x+time*sync)*freq)*0.5 + 0.5;
   //    float b = sin((st.x+offset/freq+time*sync)*freq)*0.5  + 0.5;
   //    return vec4(r, g, b, 1.0);
   // `
// }

// // generates glsl function:
// `vec4 osc(vec2 _st, float freq, float sync, float offset){
//  vec2 st = _st;
//  float r = sin((st.x-offset*2/freq+time*sync)*freq)*0.5  + 0.5;
//  float g = sin((st.x+time*sync)*freq)*0.5 + 0.5;
//  float b = sin((st.x+offset/freq+time*sync)*freq)*0.5  + 0.5;
//  return vec4(r, g, b, 1.0);
// }`


/**
 * for backwards compatability, if the transform isn't explicit about dependencies, scan the glsl for the
 * previously defined core dependencies:
 * ['_luminance','_noise','_rgbToHsv','_hsvToRgb'] ?
 * 
 * @param {string} glsl
 */
function extractDependencies(glsl) {
  /** @type {string[]} */
  var dependencies = [];
  for (const match of glsl.matchAll(/_(luminance|noise|rgbToHsv|hsvToRgb)/g)) {
    if(!dependencies.includes(match[0])) {
      dependencies.push(match[0])
    }
  }
  return dependencies;
}

class GlslTransformBase {
  /** @param {SetFunctionArg} param*/
  constructor({name, type, glsl, inputs, dependencies}) {
    this.name = name
    this.type = type
    this.inputs = inputs
    this.dependencies = dependencies || extractDependencies(glsl);
    this.glsl = glsl
  }
}

export default GeneratorFactory
