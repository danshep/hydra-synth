
  precision xxx float;
  
      uniform float _hout3_u0;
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

          
            
  vec2 rotate(vec2 _st, float angle, float speed) {
         vec2 xy = _st - vec2(0.5);
   float ang = angle + speed *time;
   xy = mat2(cos(ang),-sin(ang), sin(ang),cos(ang))*xy;
   xy += 0.5;
   return xy;
  }

          
            
  vec4 _hout2_in(vec2 st) {
    return shape(rotate(st,0.2,0.),3.,0.3,0.01);
  }
        
          
            
  vec4 _hout2_cf(vec2 _st) {
    #define CF _hout2_in
    
        vec4 c0 = CF(_st);
        vec4 c1 = CF(vec2(1.0-_st.x, _st.y));
        return (c0+c1)/2.0;
      
    #undef CF
  }
        
          
            
  vec2 scale(vec2 _st, float amount, float xMult, float yMult, float offsetX, float offsetY) {
         vec2 xy = _st - vec2(offsetX, offsetY);
   xy*=(1.0/vec2(amount*xMult, amount*yMult));
   xy+=vec2(offsetX, offsetY);
   return xy;
   
  }

          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = _hout2_cf(scale(st,_hout3_u0,1.,1.,0.5,0.5));
  }
  