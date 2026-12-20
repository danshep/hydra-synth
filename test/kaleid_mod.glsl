
  precision xxx float;
  
      uniform sampler2D tex0;
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 gradient(vec2 _st, float speed) {
         return vec4(_st, sin(time*speed), 1.0);
  }

          
            
  vec2 modulateKaleid(vec2 _st, vec4 _c0, float nSides) {
         vec2 st = _st - 0.5;
   float r = length(st);
   float a = atan(st.y, st.x);
   float pi = 2.*3.1416;
   a = mod(a,pi/nSides);
   a = abs(a-pi/nSides/2.);
   return (_c0.r+r)*vec2(cos(a), sin(a));
  }

          
            
  vec4 src(vec2 _st, sampler2D tex) {
         //  vec2 uv = gl_FragCoord.xy/vec2(1280., 720.);
   return texture2D(tex, fract(_st));
  }

          
            
            vec4 _hout1(vec2 st) {
              
         vec4 c = src(st, tex0);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         st = modulateKaleid(st, _hout1(st), 3.);
         
         vec4 c = gradient(st, 1.);
    gl_FragColor = c;
  }
  