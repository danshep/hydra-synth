
  precision xxx float;
  
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
         vec2 st = _st;
   float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
   float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   return vec4(r, g, b, 1.0);
  }

          
            
  vec4 blend(vec4 _c0, vec4 _c1, float amount) {
         return _c0*(1.0-amount)+_c1*amount;
  }

          
            
            vec4 _hout1_i01(vec2 st) {
              
         vec4 c = osc(st, 3., 0.1, 0.);
              return c
            }
          
          
            
            vec4 _hout1(vec2 st) {
              
         
         vec4 c = osc(st, 2., 0.1, 0.);
         c = blend(c, _hout1_i01(st), 0.5);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         vec4 c = osc(st, 1., 0.1, 0.);
         c = blend(c, _hout1(st), 0.25);
    gl_FragColor = c;
  }
  