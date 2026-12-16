
  precision xxx float;
  
      uniform sampler2D tex0;
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 src(vec2 _st, sampler2D tex) {
         //  vec2 uv = gl_FragCoord.xy/vec2(1280., 720.);
   return texture2D(tex, fract(_st));
  }

          
            
  vec4 color(vec4 _c0, float r, float g, float b, float a) {
         vec4 c = vec4(r, g, b, a);
   vec4 pos = step(0.0, c); // detect whether negative
   // if > 0, return r * _c0
   // if < 0 return (1.0-r) * _c0
   return vec4(mix((1.0-_c0)*abs(c), c*_c0, pos));
  }

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         vec4 c = src(st, tex0);
         c = color(c, 0.9, 0.4, 0.1, 1.);
    gl_FragColor = c;
  }
  