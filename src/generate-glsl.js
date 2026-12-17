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

  var fragColor = generateGlsl(transforms, shaderParams)('c', 'st')
  // console.log(gen)

  let uniforms = {}
  shaderParams.uniforms.forEach((uniform) => uniforms[uniform.name] = uniform )
  uniforms = Object.values(uniforms);

  var frag = `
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

  ${shaderParams.glslFunctions.map((transform) => {
    return `
            ${transform.glsl}
          `
  }).join('')}

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    ${fragColor}
    gl_FragColor = c;
  }
  `
  return {frag, uniforms: uniforms.map((u) => u.value)};
}

function generateInputName(v, index) {
   return `${v}_i${index}`
}

function generateGlsl (transforms, shaderParams) {
  var generator = (c, uv) => ''

  const addGlslFunction = function(synth, transform) {
    if(!contains(transform, shaderParams.glslFunctions)) {
      console.log(transform.name, transform.dependencies);
      transform.dependencies.forEach((name) => {
        const dependency = synth.glslTransforms[name];
        if(dependency) { 
          addGlslFunction(synth, dependency);
        } else {
          throw new Error("Missing dependency " + name);          
        }
      })
      shaderParams.glslFunctions.push(transform);
    }
  }

  transforms.forEach((transform,i) => {
    // Accumulate uniforms to lazily add them to the output shader
    let inputs = formatArguments(transform, shaderParams.uniforms.length)
    inputs.forEach((input) => {
      if (input.isUniform) shaderParams.uniforms.push(input)
    })

    // Lazily generate glsl function definition
    // TODO: grabbing the synth off the transform feels like a hack, we should have the synth in scope more directly than that
    addGlslFunction(transform.synth, transform.transform)

    var prev = generator

    if (transform.transform.type === 'src') {
      generator = (c, uv) =>
        `${generateInputs(inputs, shaderParams)(`${c}${i}`,uv)}
         vec4 ${c} = ${shaderString(`${c}${i}`, uv, transform.name, inputs)};`
    } else if (transform.transform.type === 'color') {
      generator = (c, uv) =>
        `${generateInputs(inputs, shaderParams)(`${c}${i}`,uv)}
         ${prev(c,uv)}
         ${c} = ${shaderString(`${c}${i}`, `${c}`, transform.name, inputs)};`
    } else if (transform.transform.type === 'coord') {
      generator = (c, uv) =>
        `${generateInputs(inputs, shaderParams)(`${c}${i}`,uv)}
         ${uv} = ${shaderString(`${c}${i}`, `${uv}`, transform.name, inputs)};
         ${prev(c, uv)}`
    } else if (transform.transform.type === 'combine') {
      generator = (c,uv) =>
        // combining two generated shader strings (i.e. for blend, mult, add funtions)
        `${generateInputs(inputs, shaderParams)(`${c}${i}`,uv)}
         ${prev(c,uv)}
         ${c} = ${shaderString(`${c}${i}`, `${c}`, transform.name, inputs)};`
    } else if (transform.transform.type === 'combineCoord') {
      // combining two generated shader strings (i.e. for modulate functions)
      generator = (c,uv) =>
        `${generateInputs(inputs, shaderParams)(`${c}${i}`,uv)}
         ${uv} = ${shaderString(`${c}${i}`, `${uv}`, transform.name, inputs)};
         ${prev(c,uv)}`
    }
  })

  return generator
}

function generateInputs(inputs, shaderParams) {
  let generator = (c,uv) => ''
  var prev = generator
  inputs.forEach((input,i) => {
    if (input.value.transforms) {
      prev = generator
      generator = (c, uv) => {
        let ci =  generateInputName(c, i)
        let uvi = generateInputName(`${uv}_${c}`, i)
        return `vec2 ${uvi} = ${uv};${prev(c,uv)}
         ${generateGlsl(input.value.transforms, shaderParams)(ci,uvi)}`
      }
    }
  })

  return generator
}

// assembles a shader string containing the arguments and the function name, i.e. 'osc(uv, frequency)'
function shaderString (c, uv, method, inputs) {
  const str = inputs.map((input, i) => {
    if (input.isUniform) {
      return input.name
    } else if (input.value && input.value.transforms) {
      // this by definition needs to be a generator
      // use the variable created for generator inputs in `generateInputs`
      return generateInputName(c, i)
    }
    return input.value
  }).reduce((p, c) => `${p}, ${c}`, '')

  return `${method}(${uv}${str})`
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



