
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

          
            
  vec4 blend(vec4 _c0, vec4 _c1, float amount) {
         return _c0*(1.0-amount)+_c1*amount;
  }

          
            
  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
         vec2 st = _st;
   float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
   float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   return vec4(r, g, b, 1.0);
  }

          
            
            vec4 _hout1(vec2 st) {
              
         vec4 c = osc(st, 8., 0.1, 0.);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         vec4 c = src(st, tex0);
         c = blend(c, _hout1(st), 0.1);
    gl_FragColor = c;
  }
  