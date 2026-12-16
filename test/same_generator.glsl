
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

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    vec2 st_c1_i0 = st;
         vec2 st_c1_i0_c1_i01_i0 = st_c1_i0;
         
         vec4 c1_i01_i0 = osc(st_c1_i0_c1_i01_i0, 3., 0.1, 0.);
         
         vec4 c1_i0 = osc(st_c1_i0, 2., 0.1, 0.);
         c1_i0 = blend(c1_i0, c1_i01_i0, 0.5);
         
         vec4 c = osc(st, 1., 0.1, 0.);
         c = blend(c, c1_i0, 0.25);
    gl_FragColor = c;
  }
  