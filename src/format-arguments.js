import arrayUtils from './lib/array-utils.js'

// [WIP] how to treat different dimensions (?)
const DEFAULT_CONVERSIONS = {
  float: {
    'vec4': { name: 'sum', args: [[1, 1, 1, 1]] },
    'vec2': { name: 'sum', args: [[1, 1]] }
  }
}

const ensure_decimal_dot = (val) => {
  val = val.toString()
  if (val.indexOf('.') < 0) {
    val += '.'
  }
  return val
}


/** @type {import('./types.js').FormatArguments} */
export default function formatArguments(transform) {
  const defaultArgs = transform.transform.inputs.slice(transform.transform.fixedArgs)
  const userArgs = transform.userArgs
  const { generators } = transform.synth
  const { src } = generators // depends on synth having src() function
  return defaultArgs.map((input, index) => {
    // if the user hasn't passed a value, fall back to default
    const base = {
      type: input.type, //
      isUniform: false,
      name: input.name
    }  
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
          ...base, 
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
          ...base, 
          isUniform: true, 
          value: (context, props, _batchId) => arrayUtils.getValue(arrayValue)(props)
        }
      } else if (typeof value === 'number') {
        return {...base, value: ensure_decimal_dot(value)}
      } else {
        throw new Error("${transform.name}() expected to receive a number")
      }
    } else if (input.type.startsWith('vec')) {
      if(typeof value === 'object') {
        if (Array.isArray(value)) {
          return {...base, value: `${input.type}(${value.map(ensure_decimal_dot).join(', ')})` }
        } else if( value.getTexture && input.type === 'vec4') {
          return {...base, value: src(value)};
        } else if( value.transforms) {
          return {...base, value: value};
        }
      }
      throw new Error(`${transform.name}() expected to receive a vec, texture or transform`)
    } else if (input.type === 'sampler2D') {
      // typedArg.tex = typedArg.value
      var x = value
      if (!x || typeof x.getTexture !== 'function') {
        throw new Error(`${transform.name}() expects a texture source (such as s0 or o0) for argument "${input.name}", but received ${x}`)
      }
      value = () => (x.getTexture())
      return {...base, isUniform: true, value}
    } else {
      //throw new Error(`${transform.name}() expects unknown argument type ${input.type}`)
      return {...base, value: value};
    }
  })
}

