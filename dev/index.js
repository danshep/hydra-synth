
const Hydra = require('./../')
// import Hydra from './../src/index.js'
const loop = require('raf-loop')
const { fugitiveGeometry, exampleVideo, exampleResize, nonGlobalCanvas } = require('./examples.js')

// console.log('HYDRA', Hydra)
// const HydraShaders = require('./../shader-generator.js')

function init () {

//   const canvas = document.createElement('canvas')
//   canvas.style.backgroundColor = "#000"
//   canvas.width = 800
//   canvas.height = 200
//   document.body.appendChild(canvas)
//   // canvas.style.width = '100%'
//   // canvas.style.height = '100%'
// //  exampleCustomCanvas()



window.hydra = new Hydra({detectAudio:false, makeGlobal: true})

setFunction({
  name: 'blur',
  type: 'renderpass',
  inputs: [
    {
      type: 'float',
      name: 'directionX',
      default: 1.0
    },{
      type: 'float',
      name: 'directionY',
      default: 0.0
    }
  ],
  glsl: `
  vec2 direction = vec2(directionX, directionY);
  vec4 color = vec4(0.0);
  vec2 off1 = vec2(1.411764705882353) * direction /resolution;
  vec2 off2 = vec2(3.2941176470588234) * direction /resolution;
  vec2 off3 = vec2(5.176470588235294) * direction /resolution;
  color += texture2D(_tex, _st) * 0.1964825501511404;
  color += texture2D(_tex, _st + (off1)) * 0.2969069646728344;
  color += texture2D(_tex, _st - (off1)) * 0.2969069646728344;
  color += texture2D(_tex, _st + (off2)) * 0.09447039785044732;
  color += texture2D(_tex, _st - (off2)) * 0.09447039785044732;
  color += texture2D(_tex, _st + (off3)) * 0.010381362401148057;
  color += texture2D(_tex, _st - (off3)) * 0.010381362401148057;
  return color;`  
})
setFunction({
  name: 'radialblur',
  type: 'renderpass',
  inputs: [
    {
      type: 'float',
      name: 'amount',
      default: 1.0
    },
    {
      type: 'float',
      name: 'offsetX',
      default: 0.5
    },
    {
      type: 'float',
      name: 'offsetY',
      default: 0.5
    }        
  ],
  dependencies: ['blur'],
  glsl: `
    return blur(_st, _tex, (offsetX - _st.x) * amount, (offsetY - _st.y) * amount);
  `
})
//osc().out()
//osc().rotate(2).blend(osc()).rotate(1).out()
s0.initVideo("https://samplelib.com/mp4/sample-5s.mp4")
src(s0).radialblur(15).out()
//src(s0).layer(src(s0).mask(shape(4,.8)).blur(1,0).blur(0,1)).layer(src(s0).invert().mask(shape(4))).out()
// console.log(hydra)
// window.hydra = hydra
// // //osc().out()
// exampleVideo()
// exampleResize()
//nonGlobalCanvas()

//src(s0).repeat().out()
}

window.onload = init
