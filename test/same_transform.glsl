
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

          
            
  vec2 rotate(vec2 _st, float angle, float speed) {
         vec2 xy = _st - vec2(0.5);
   float ang = angle + speed *time;
   xy = mat2(cos(ang),-sin(ang), sin(ang),cos(ang))*xy;
   xy += 0.5;
   return xy;
  }

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         st = rotate(st, 0.3, 0.);
         
         st = rotate(st, 0.2, 0.);
         
         st = rotate(st, 0.1, 0.);
         
         vec4 c = osc(st, 60., 0.1, 0.);
    gl_FragColor = c;
  }
  