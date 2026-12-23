
  precision xxx float;
  
      uniform sampler2D _hout1_i00_u0;
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 gradient(vec2 _st, float speed) {
         return vec4(_st, sin(time*speed), 1.0);
  }

          
            
  vec4 src(vec2 _st, sampler2D tex) {
         //  vec2 uv = gl_FragCoord.xy/vec2(1280., 720.);
   return texture2D(tex, fract(_st));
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

          
            
        vec2 _hout1(vec2 st) {
          return modulateKaleid(st,src(st,_hout1_i00_u0),3.);
        }
      
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = gradient(_hout1(st),1.);
  }
  