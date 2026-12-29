
import Output from './output.js'
import loop from 'raf-loop'
import Source from './hydra-source.js'
import MouseTools from './lib/mouse.js'
import Audio from './lib/audio.js'
import VidRecorder from './lib/video-recorder.js'
import ArrayUtils from './lib/array-utils.js'
// import strudel from './lib/strudel.js'
import Sandbox from './eval-sandbox.js'
import Generator from './generator-factory.js'
import { setDebug, debugLog } from './lib/log.js'
import REGL from 'regl'
import HydraSource from './hydra-source.js'
// const window = global.window

/**
 * @import {PatchBay, Canvas, SetFunctionArg} from './types.js'
 */

const Mouse = MouseTools()
// to do: add ability to pass in certain uniforms and transforms

// create main output canvas and add to screen
/**
 * @type { (...args: [Canvas,any,any]|[undefined,number,number]) => {canvas: Canvas, width: number, height: number} }
 */
function _initCanvas (canvas, width, height) {
  if (canvas) {
    return {canvas, width: canvas.width, height: canvas.height}
  } else {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.imageRendering = 'pixelated'
    document.body.appendChild(canvas)
    return {canvas, width, height}
  }
}

/**
 * @param {Canvas} canvas
 * @param {string} precision
 */
function _initRegl (canvas, precision) {
  const regl = REGL({
  //  profile: true,
    canvas: canvas,
    pixelRatio: 1//,
    // extensions: [
    //   'oes_texture_half_float',
    //   'oes_texture_half_float_linear'
    // ],
    // optionalExtensions: [
    //   'oes_texture_float',
    //   'oes_texture_float_linear'
    //]
  })

  // This clears the color buffer to black and the depth buffer to 1
  regl.clear({
    color: [0, 0, 0, 1]
  })

  const renderAll = regl({
    frag: `
    precision ${precision} float;
    varying vec2 uv;
    uniform sampler2D tex0;
    uniform sampler2D tex1;
    uniform sampler2D tex2;
    uniform sampler2D tex3;

    void main () {
      vec2 st = vec2(1.0 - uv.x, uv.y);
      st*= vec2(2);
      vec2 q = floor(st).xy*(vec2(2.0, 1.0));
      int quad = int(q.x) + int(q.y);
      st.x += step(1., mod(st.y,2.0));
      st.y += step(1., mod(st.x,2.0));
      st = fract(st);
      if(quad==0){
        gl_FragColor = texture2D(tex0, st);
      } else if(quad==1){
        gl_FragColor = texture2D(tex1, st);
      } else if (quad==2){
        gl_FragColor = texture2D(tex2, st);
      } else {
        gl_FragColor = texture2D(tex3, st);
      }

    }
    `,
    vert: `
    precision ${precision} float;
    attribute vec2 position;
    varying vec2 uv;

    void main () {
      uv = position;
      gl_Position = vec4(1.0 - 2.0 * position, 0, 1);
    }`,
    attributes: {
      position: [
        [-2, 0],
        [0, -2],
        [2, 2]
      ]
    },
    uniforms: {
      tex0: regl.prop('tex0'),
      tex1: regl.prop('tex1'),
      tex2: regl.prop('tex2'),
      tex3: regl.prop('tex3')
    },
    count: 3,
    depth: { enable: false }
  })

  const renderFbo = regl({
    frag: `
    precision ${precision} float;
    varying vec2 uv;
    uniform vec2 resolution;
    uniform sampler2D tex0;

    void main () {
      gl_FragColor = texture2D(tex0, vec2(1.0 - uv.x, uv.y));
    }
    `,
    vert: `
    precision ${precision} float;
    attribute vec2 position;
    varying vec2 uv;

    void main () {
      uv = position;
      gl_Position = vec4(1.0 - 2.0 * position, 0, 1);
    }`,
    attributes: {
      position: [
        [-2, 0],
        [0, -2],
        [2, 2]
      ]
    },
    uniforms: {
      tex0: regl.prop('tex0'),
      resolution: regl.prop('resolution')
    },
    count: 3,
    depth: { enable: false }
  })
  return {regl, renderAll, renderFbo};
}

/**
 * @template {object} PROPS
 */
class HydraRenderer {

  /**
   * @param {object} obj
   * @param {Canvas=} obj.canvas 
   * @param {number=} obj.width,
   * @param {number=} obj.height,
   * @param {boolean=} obj.autoLoop
   * @param {boolean=} obj.makeGlobal
   * @param {number=} obj.numSources
   * @param {number=} obj.numOutputs
   * @param {boolean=} obj.detectAudio
   * @param {boolean=} obj.enableStreamCapture
   * @param {SetFunctionArg[] | SetFunctionArg=} obj.extendTransforms
   * @param {boolean=} obj.debug
   * @param {PatchBay=} obj.pb
   * @param {string=} obj.precision
   */
  constructor ({
    pb = undefined,
    width = 1280,
    height = 720,
    numSources = 4,
    numOutputs = 4,
    makeGlobal = true,
    autoLoop = true,
    detectAudio = true,
    enableStreamCapture = true,
    canvas,
    precision,
    extendTransforms, // add your own functions on init
    debug = false // enable non-error console logging
  } = {}) {

    setDebug(debug)

    ArrayUtils.init()

    this.pb = pb

    this.renderAll = false
    this.detectAudio = detectAudio;

    ({canvas, width, height} = _initCanvas(canvas, width, height))
    this.canvas = canvas;
    this.height = height;
    this.width = width;

    // boolean to store when to save screenshot
    this.saveFrame = false

    // only allow valid precision options
    let precisionOptions = ['lowp','mediump','highp']
    if(precision && precisionOptions.includes(precision.toLowerCase())) {
      this.precision = precision.toLowerCase()
      //
      // if(!precisionValid){
      //   console.warn('[hydra-synth warning]\nConstructor was provided an invalid floating point precision value of "' + precision + '". Using default value of "mediump" instead.')
      // }
    } else {
      let isIOS =
    (/iPad|iPhone|iPod/.test(navigator.platform) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
    !window.MSStream;
      this.precision = isIOS ? 'highp' : 'mediump'
    }

    let {regl, renderAll, renderFbo} = _initRegl(canvas, this.precision);
    this.regl = regl;
    this.renderAll = renderAll;
    this.renderFbo = renderFbo;

    /** @type {Output<PROPS>[]} */
    this.o = []
    this._initOutputs(numOutputs)
    this.output = this.o[0];

    // object that contains all properties that will be made available on the global context and during local evaluation
    this.synth = {
      time: 0,
      bpm: 30,
      width: this.width,
      height: this.height,
      fps: undefined,
      stats: {
        fps: 0
      },
      speed: 1,
      mouse: Mouse,
      render: this._render.bind(this),
      setResolution: this.setResolution.bind(this),
      update: (dt) => {},// user defined update function
      afterUpdate: (dt) => {},// user defined function run after update
      hush: this.hush.bind(this),
      tick: this.tick.bind(this),
      screencap:  () => { this.saveFrame = true },
      loadScript: this.loadScript.bind(this),
      ...(Object.fromEntries(this.o.map((o,index) => [`o${index}`, o]))),
    }

    this.timeSinceLastUpdate = 0
    this._time = 0 // for internal use, only to use for deciding when to render frames

    this.extendTransforms = extendTransforms

    // if stream capture is enabled, this object contains the capture stream
    this.captureStream = null

    this.generator = undefined

    /** @type {HydraSource[]} */
    this.s = []
    this._initSources(numSources)
    this._generateGlslTransforms()

    if (enableStreamCapture) {
      try {
        this.captureStream = this.canvas.captureStream(25)
        // to do: enable capture stream of specific sources and outputs
        this.synth.vidRecorder = new VidRecorder(this.captureStream)
      } catch (e) {
        console.warn('[hydra-synth warning]\nnew MediaSource() is not currently supported on iOS.')
        console.error(e)
      }
    }

    if(detectAudio) this._initAudio()

    if(autoLoop) loop(this.tick.bind(this)).start()

    // final argument is properties that the user can set, all others are treated as read-only
    this.sandbox = new Sandbox(this.synth, makeGlobal, ['speed', 'update', 'afterUpdate', 'bpm', 'fps'])
  }

  /** @param {string} code */
  eval(code) {
    this.sandbox.eval(code)
  }

  /**
   * @param {((blob: Blob) => void)=} callback 
   */
  getScreenImage(callback) {
    this.imageCallback = callback || ((blob)=> {
      if(blob) {
        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = URL.createObjectURL(blob)
        let d = new Date()
        a.download = `hydra-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-${d.getHours()}.${d.getMinutes()}.${d.getSeconds()}.png`
        document.body.appendChild(a)

        debugLog(a.href)
        setTimeout(() => {
          document.body.removeChild(a);
          window.URL.revokeObjectURL(a.href);
        }, 300);        
        a.click()
      }
    });
    this.saveFrame = true
  }

  hush() {
    this.s.forEach((source) => {
      source.clear()
    })
    this.o.forEach((output) => {
      this.synth.solid(0, 0, 0, 0).out(output)
    })
    this.synth.render(this.o[0])
    // this.synth.update = (dt) => {}
    this.sandbox.set('update', (dt) => {})
    this.sandbox.set('afterUpdate', (dt) => {})
  }

  /**
   * Waits for any sources to finish loading
   * 
   * @returns {Promise<*>}
   */
  ready() {
    return Promise.all(this.s.map((s) => s.ready()))
  }

  /**
   * @param {string} url 
   * @returns {Promise<void>}
   */
  loadScript(url = "") {
    return new Promise((res, rej) => {
      var script = document.createElement("script");
      script.onload = function () {
        debugLog(`loaded script ${url}`);
        res();
      };
      script.onerror = (err) => {
        console.log(`error loading script ${url}`, "log-error");
        //TODO: should this do a reject?
        res()
      };
      script.src = url;
      document.head.appendChild(script);
    });
  }

  /**
   * @param {number} width 
   * @param {number} height 
   */
  setResolution(width, height) {
  //  console.log(width, height)
    this.canvas.width = width
    this.canvas.height = height
    this.width = width // is this necessary?
    this.height = height // ?
    this.sandbox.set('width', width)
    this.sandbox.set('height', height)
    debugLog(this.width)
    this.o.forEach((output) => {
      output.resize(width, height)
    })
    this.s.forEach((source) => {
      source.resize(width, height)
    })
    this.regl._refresh()
     debugLog(this.canvas.width)
  }

  canvasToImage () {
    this.canvas.toBlob( (blob) => {
        if(self.imageCallback){
          self.imageCallback(blob)
          delete self.imageCallback
        }
    }, 'image/png')
  }

  _initAudio () {
    const that = this
    this.synth.a = new Audio({
      numBins: 4,
      parentEl: this.canvas.parentNode
      // changeListener: ({audio}) => {
      //   that.a = audio.bins.map((_, index) =>
      //     (scale = 1, offset = 0) => () => (audio.fft[index] * scale + offset)
      //   )
      //
      //   if (that.makeGlobal) {
      //     that.a.forEach((a, index) => {
      //       const aname = `a${index}`
      //       window[aname] = a
      //     })
      //   }
      // }
    })
  }

  /** @param {number} numOutputs */
  _initOutputs (numOutputs) {
    while(this.o.length + 1 < numOutputs) { 
      const index = this.o.length;
      this.o.push(new Output({
        id: index,
        regl: this.regl,
        width: this.width,
        height: this.height,
        precision: this.precision,
        label: `o${index}`
      }))
    }
  }

  /** @param {number} numSources */
  _initSources (numSources) {
    while(this.s.length < numSources) {
      this.createSource(this.s.length)
    }
  }

  /** @param {number} i */
  createSource (i) {
    let s = new Source({regl: this.regl, pb: this.pb, width: this.width, height: this.height, label: `s${i}`})
    this.synth['s' + this.s.length] = s
    this.s.push(s)
    return s
  }

  _generateGlslTransforms () {
    var self = this
    this.generator = new Generator({
      defaultOutput: this.o[0],
      defaultUniforms: this.o[0].uniforms,
      extendTransforms: this.extendTransforms,
      changeListener: ({type, method, synth}) => {
          if (type === 'add') {
            self.synth[method] = synth.generators[method]
            if(self.sandbox) self.sandbox.add(method)
          } else if (type === 'remove') {
            // what to do here? dangerously deleting window methods
            //delete window[method]
          }
      //  }
      }
    })
    this.synth.setFunction = this.generator.setFunction.bind(this.generator)
  }

  /** @param {Output<PROPS>} output */
  _render (output) {
    if (output) {
      this.output = output
      this.isRenderingAll = false
    } else {
      this.isRenderingAll = true
    }
  }

  // dt in ms
  tick (dt, uniforms) {
    try {
    this.sandbox.tick()
    if(this.detectAudio === true) this.synth.a.tick()
  //  let updateInterval = 1000/this.synth.fps // ms
    this.sandbox.set('time', this.synth.time += dt * 0.001 * this.synth.speed)
    this.timeSinceLastUpdate += dt
    if(!this.synth.fps || this.timeSinceLastUpdate >= 1000/this.synth.fps) {
    //  console.log(1000/this.timeSinceLastUpdate)
      this.synth.stats.fps = Math.ceil(1000/this.timeSinceLastUpdate)
      if(this.synth.update) {
        try { this.synth.update(this.timeSinceLastUpdate) } catch (e) { console.log(e) }
      }
    //  console.log(this.synth.speed, this.synth.time)
      for (let i = 0; i < this.s.length; i++) {
        this.s[i].tick(this.synth.time)
      }
    //  console.log(this.canvas.width, this.canvas.height)
      const currentTime = this.synth.time;
      for (let i = 0; i < this.o.length; i++) {
        this.o[i].tick({
          time: currentTime,
          mouse: this.synth.mouse,
          bpm: this.synth.bpm,
          resolution: [this.canvas.width, this.canvas.height]
        })
      }
      if (this.isRenderingAll) {
        this.renderAll({
          tex0: this.o[0].getCurrent(),
          tex1: this.o[1].getCurrent(),
          tex2: this.o[2].getCurrent(),
          tex3: this.o[3].getCurrent(),
          resolution: [this.canvas.width, this.canvas.height]
        })
      } else {

        this.renderFbo({
          tex0: this.output.getCurrent(),
          resolution: [this.canvas.width, this.canvas.height]
        })
      }
      if(this.synth.afterUpdate) {
        try { this.synth.afterUpdate(this.timeSinceLastUpdate) } catch (e) { console.log(e) }
      }
      this.timeSinceLastUpdate = 0
    }
    if(this.saveFrame === true) {
      this.canvasToImage()
      this.saveFrame = false
    }
  } catch(e) {
    console.warn('Error during tick():', e)
  //  this.regl.poll()
  }
}


}

export default HydraRenderer
