import formatArguments from './format-arguments.js'

// Add extra functionality to Array.prototype for generating sequences in time
import arrayUtils from './lib/array-utils.js'



// converts a tree of javascript functions to a shader
export default function (transforms) {
    var shaderParams = {
      uniforms: [], // list of uniforms used in shader
      glslFunctions: [], // list of functions used in shader
      fragColor: ''
    }

    var gen = generateGlsl(transforms, shaderParams, '_hout')('st')
    // console.log(gen)

    shaderParams.fragColor = gen
    // remove uniforms with duplicate names
    let uniforms = {}
    shaderParams.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform)
    shaderParams.uniforms = Object.values(uniforms)
    return shaderParams
}

function generateInputName(v, index) {
   return `${v}_i${index}`
}

function generateGlsl (transforms, shaderParams, prefix) {
  var generator = (uv) => '';

  const addGlslFunction = function(synth, transform) {
    if(!contains(transform, shaderParams.glslFunctions)) {
      transform.dependencies.forEach((name) => {
        const dependency = synth.glslTransforms[name];
        if(dependency) { 
          addGlslFunction(synth, dependency);
        } else {
          throw new Error("Missing dependency " + name);          
        }
      })
      shaderParams.glslFunctions.push({name: transform.name, glsl: transform.glslFunction});
    }
  }

  transforms.forEach((transform,i) => {
    // Accumulate uniforms to lazily add them to the output shader
    let inputs = formatArguments(transform, shaderParams.uniforms.length)
    inputs.forEach((input) => {
      if (input.isUniform) shaderParams.uniforms.push(input)
    })

    const prev = generator;

    if (transform.transform.type === 'colorf') {
      generator = (uv) => {
        const name = `${prefix}_${i}`;
        const in_name = `${name}_in`
        shaderParams.glslFunctions.push({
          name: in_name,
          glsl: `
            vec4 ${in_name}(vec2 st) {
              return ${prev('st')};
            }
          `
        })
        shaderParams.glslFunctions.push({
          name: name,
          glsl: `
            ${transform.transform.returnType} ${name}(${transform.transform.argString}) {
              #define CF ${in_name}
              ${transform.transform.glsl}
              #undef CF
            }
          `
        })
        return generateShaderString(name, 'st', inputs, shaderParams, `${prefix}_${i}`);
      }
    } else {
      // Lazily generate glsl function definition
      // TODO: grabbing the synth off the transform feels like a hack, we should have the synth in scope more directly than that
      addGlslFunction(transform.synth, transform.transform)

      if (transform.transform.type === 'src') {
        generator = (uv) => generateShaderString(transform.name, uv, inputs, shaderParams, `${prefix}_${i}`);   
      } else if (transform.transform.type === 'color') {
        generator = (uv) => {        
          return generateShaderString(transform.name, prev(uv), inputs, shaderParams, `${prefix}_${i}`);
        }
      } else if (transform.transform.type === 'coord') {
        generator = (uv) => {        
          return prev(generateShaderString(transform.name, uv, inputs, shaderParams, `${prefix}_${i}`));
        }
      } else if (transform.transform.type === 'combine') {
        generator = (uv) => {        
          return generateShaderString(transform.name, prev(uv), inputs, shaderParams, `${prefix}_${i}`);
        }
      } else if (transform.transform.type === 'combineCoord') {
        generator = (uv) => {        
          return prev(generateShaderString(transform.name, uv, inputs, shaderParams, `${prefix}_${i}`));
        }
      }
    }
  })

  return generator;
}

function generateShaderArgs(inputs, shaderParams, prefix) {
  return inputs.map((input, i) => {
    if (input.isUniform) {
      return input.name
    } else if (input.value && input.value.transforms) {
      const name = `${prefix}_${i}`
      shaderParams.glslFunctions.push({
        name: name,
        glsl: `
          vec4 ${name}(vec2 st) {
            return ${generateGlsl(input.value.transforms, shaderParams, name)('st')};
          }
        `
      })
      return `${name}(st)`
    } else {
      return input.value
    }
  }).reduce((p, c) => `${p}, ${c}`, '')
}

function generateShaderString(method, prev, inputs, shaderParams, prefix) {
  const str = generateShaderArgs(inputs, shaderParams, prefix);
  return `${method}(${prev}${str})`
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



