import generateGlsl from './generate-glsl.js'

// const formatArguments = require('./glsl-utils.js').formatArguments
/**
 * @import {GlslTransform, GlslTransformDataCallData} from './types.js'
 * @import GeneratorFactory from './generator-factory.js'
 * @import Output from import('./output.js')
 */
class GlslSource {
  /**
   * @param {GlslTransformDataCallData & {defaultOutput: Output, synth: GeneratorFactory, defaultUniforms: string[]}} obj 
   */
constructor(obj) {
  /** @type {GlslTransformDataCallData[]} */
  this.transforms = []
  this.transforms.push(obj)
  this.defaultOutput = obj.defaultOutput
  this.synth = obj.synth
  this.type = 'GlslSource'
  this.defaultUniforms = obj.defaultUniforms
  return this
}

/** @param {GlslTransformDataCallData} obj */
addTransform(obj)  {
    this.transforms.push(obj)
}

/** @param {Output=} _output */
out(_output) {
  var output = _output || this.defaultOutput

// output.renderPasses(glsl)
  if(output) try {
    var glsl = this.glsl(output)
    output.render(glsl)
  } catch (error) {
    console.warn('shader could not compile', error)
  }
}

/** @param {Output=} _output */
glsl(_output) {
  /** @type {Output} */
  var output = _output || this.defaultOutput  
  var passes = []

  if (this.transforms.length > 0) {
    const {frag, uniforms} = this.compile(this.transforms);
    //TODO: precision should be added by the output when it renders the frag,
    // for the time being, leave this as-is in case anything is directly integrating with the
    // compile() or glsl() function
    const frag2 = `
  precision ${output.precision} float;${frag}`    
    passes.push({frag: frag2, uniforms: {...output.uniforms, ...uniforms}})
  }

  return passes
}

  /** @param {GlslTransformDataCallData[]} transforms */
compile(transforms) {
  return generateGlsl(transforms, this.synth)
}
}

export default GlslSource
