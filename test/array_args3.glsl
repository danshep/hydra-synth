
  precision xxx float;
  
      uniform float sides0;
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

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         vec4 c = shape(st, sides0, 0.3, 0.01);
    gl_FragColor = c;
  }
  