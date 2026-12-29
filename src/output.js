//const transforms = require('./glsl-transforms.js')
/** @import REGL from 'regl' */

/**
 * @template {object} PROPS
 */
class Output {
  /** @type {REGL.Regl} */
  regl;
  /** @type {string} */
  precision;
  /** @type {(props: PROPS) => void} */
  draw;
  /** @type {0 | 1} */
  pingPongIndex;
  /** @type {[REGL.Framebuffer2D, REGL.Framebuffer2D]} */
  fbos;
  /** @type {REGL.Framebuffer2D[]} */
  intermediateFbos;  
  /** @type {number} */
  width;
  /** @type {number} */
  height;

  /** @param {{id: number, regl: REGL.Regl, precision: string, label: string, width: number, height: number}} obj */
  constructor({ id, regl, precision, label = "", width, height}) {
    this.id = id;
    this.regl = regl
    this.precision = precision
    this.label = label
    this.positionBuffer = this.regl.buffer([
      [-2, 0],
      [0, -2],
      [2, 2]
    ])
    this.draw = () => {}
    this.init()
    this.pingPongIndex = 0
    /** Record<string,object> **/
    this.uniforms = {
      time: this.regl.prop('time'),
      resolution: this.regl.prop('resolution')
    }
    // for each output, create two fbos for pingponging
    this.width = width;
    this.height = height;
    this.intermediateFbos = []
    this.fbos = [this.createFrameBuffer(), this.createFrameBuffer()];
  }

  /**
   * @param {number} width 
   * @param {number} height 
   */
  resize(width, height) {
    this.fbos.forEach((fbo) => {
      fbo.resize(width, height)
    })
    //  console.log(this)
  }

  getCurrent() {
    return this.fbos[this.pingPongIndex]
  }

  getTexture() {
    var index = this.pingPongIndex ? 0 : 1
    return this.fbos[index]
  }

  init() {
    this.vert = `
    precision ${this.precision} float;
    attribute vec2 position;
    varying vec2 uv;

    void main () {
      uv = position;
      gl_Position = vec4(2.0 * position - 1.0, 0, 1);
    }`

    this.attributes = {
      position: this.positionBuffer
    }
    return this
  }

  /** 
   * @param {{frag: string, uniforms: object}[]} passes
   **/
  render(passes) {
    while(this.intermediateFbos.length < passes.length - 1) {
      this.intermediateFbos.push(this.createFrameBuffer());
    }
    const commands = passes.map((pass, i) => {
      var uniforms = {...pass.uniforms, prevBuffer:  () =>  {
        return this.fbos[this.pingPongIndex]
      }}
      const framebuffer = i < passes.length - 1 ? this.intermediateFbos[i] : (() => {
        this.pingPongIndex = this.pingPongIndex ? 0 : 1
        return this.fbos[this.pingPongIndex]
      })
      return this.regl({
        frag: pass.frag,
        vert: this.vert,
        attributes: this.attributes,
        uniforms: uniforms,
        count: 3,
        framebuffer: framebuffer,
      })
    })
    this.draw = (props) => {
      commands.forEach((command) => command({...props, intermediateFbos: this.intermediateFbos}))
    }
  }

  /** @param {PROPS} props */
  tick(props) {
  //  console.log(props)
    this.draw(props)
  }

  /** @private */
  createFrameBuffer() {
    return this.regl.framebuffer({
      color: this.regl.texture({
        mag: 'nearest',
        width: this.width,
        height: this.height,
        format: 'rgba'
      }),
      depthStencil: false
    })    
  }
}
export default Output