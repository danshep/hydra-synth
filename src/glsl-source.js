import generateGlsl from './generate-glsl.js'

// const formatArguments = require('./glsl-utils.js').formatArguments
/**
 * @import {GlslTransform} from './generator-factory.js'
 * @import Output from import('./output.js')
 */
class GlslSource {
  /**
   * @param {GlslTransform & {defaultOutput: Output, synth: any, defaultUniforms: any}} obj 
   */
constructor(obj) {
  /** @type {GlslTransform[]} */
  this.transforms = []
  this.transforms.push(obj)
  this.defaultOutput = obj.defaultOutput
  this.synth = obj.synth
  this.type = 'GlslSource'
  this.defaultUniforms = obj.defaultUniforms
  return this
}

/** @param {GlslTransform} obj */
addTransform(obj)  {
    this.transforms.push(obj)
}

/** @param {Output} _output */
out(_output) {
  var output = _output || this.defaultOutput

// output.renderPasses(glsl)
  if(output) try {
    var glsl = this.glsl(output)
    this.synth.currentFunctions = []
    output.render(glsl)
  } catch (error) {
    console.warn('shader could not compile', error)
  }
}

glsl() {
  //var output = _output || this.defaultOutput
  var self = this
  // uniforms included in all shaders
//  this.defaultUniforms = output.uniforms
  var passes = []
  var transforms = []
//  console.log('output', output)
  this.transforms.forEach((transform) => {
    if(transform.transform.type === 'renderpass'){
      // if (transforms.length > 0) passes.push(this.compile(transforms, output))
      // transforms = []
      // var uniforms = {}
      // const inputs = formatArguments(transform, -1)
      // inputs.forEach((uniform) => { uniforms[uniform.name] = uniform.value })
      //
      // passes.push({
      //   frag: transform.transform.frag,
      //   uniforms: Object.assign({}, self.defaultUniforms, uniforms)
      // })
      // transforms.push({name: 'prev', transform:  glslTransforms['prev'], synth: this.synth})
      console.warn('no support for renderpass')
    } else {
      transforms.push(transform)
    }
  })

  if (transforms.length > 0) passes.push(this.compile(transforms))

  return passes
}

compile(transforms) {
  const {frag, uniforms} = generateGlsl(transforms, this.synth)
  //TODO: precision should be added by the output when it renders the frag,
  // for the time being, leave this as-is in case anything is directly integrating with the
  // compile() or glsl() function
  const frag2 = `
  precision ${this.defaultOutput.precision} float;${frag}`

  return {
    frag: frag2,
    uniforms: Object.assign({}, this.defaultUniforms, uniforms)
  }
}
}

export default GlslSource
