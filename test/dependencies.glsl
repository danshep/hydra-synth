
  precision xxx float;
  
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 shape(vec2 _st, float sides, float radius, float smoothing) {
         vec2 st = _st * 2. - 1.;
   // Angle and radius from the current pixel
   float a = atan(st.x,st.y)+3.1416;
   float r = (2.*3.1416)/sides;
   float d = cos(floor(.5+a/r)*r-a)*length(st);
   return vec4(vec3(1.0-smoothstep(radius,radius + smoothing + 0.0000001,d)), 1.0);
  }

          
            
  vec2 scale(vec2 _st, float amount, float xMult, float yMult, float offsetX, float offsetY) {
         vec2 xy = _st - vec2(offsetX, offsetY);
   xy*=(1.0/vec2(amount*xMult, amount*yMult));
   xy+=vec2(offsetX, offsetY);
   return xy;
   
  }

          
            
  vec2 reverseScale(vec2 _st, float amount) {
      
        return scale(_st, 1.0/amount, 1.0, 1.0, 0.5);
      
  }

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         st = reverseScale(st, 2.);
         
         vec4 c = shape(st, 4., 0.3, 0.01);
    gl_FragColor = c;
  }
  