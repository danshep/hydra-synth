
  precision xxx float;
  
  uniform float time;
  uniform vec2 resolution;
  varying vec2 uv;
  uniform sampler2D prevBuffer;

  
            
  vec4 voronoi(vec2 _st, float scale, float speed, float blending) {
         vec3 color = vec3(.0);
   // Scale
   _st *= scale;
   // Tile the space
   vec2 i_st = floor(_st);
   vec2 f_st = fract(_st);
   float m_dist = 10.;  // minimun distance
   vec2 m_point;        // minimum point
   for (int j=-1; j<=1; j++ ) {
   for (int i=-1; i<=1; i++ ) {
   vec2 neighbor = vec2(float(i),float(j));
   vec2 p = i_st + neighbor;
   vec2 point = fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);
   point = 0.5 + 0.5*sin(time*speed + 6.2831*point);
   vec2 diff = neighbor + point - f_st;
   float dist = length(diff);
   if( dist < m_dist ) {
   m_dist = dist;
   m_point = point;
   }
   }
   }
   // Assign a color using the closest point position
   color += dot(m_point,vec2(.3,.6));
   color *= 1.0 - blending*m_dist;
   return vec4(color, 1.0);
  }

          
            float _luminance(vec3 rgb){
      const vec3 W = vec3(0.2125, 0.7154, 0.0721);
      return dot(rgb, W);
    }
          
            
  vec4 mask(vec4 _c0, vec4 _c1) {
         float a = _luminance(_c1.rgb);
  return vec4(_c0.rgb*a, a*_c0.a);
  }

          
            
  vec4 mult(vec4 _c0, vec4 _c1, float amount) {
         return _c0*(1.0-amount)+(_c0*_c1)*amount;
  }

          
            
  vec4 gradient(vec2 _st, float speed) {
         return vec4(_st, sin(time*speed), 1.0);
  }

          
            
            vec4 _hout2(vec2 st) {
              
         vec4 c = gradient(st, 0.2);
              return c
            }
          
          
            
  vec4 shape(vec2 _st, float sides, float radius, float smoothing) {
         vec2 st = _st * 2. - 1.;
   // Angle and radius from the current pixel
   float a = atan(st.x,st.y)+3.1416;
   float r = (2.*3.1416)/sides;
   float d = cos(floor(.5+a/r)*r-a)*length(st);
   return vec4(vec3(1.0-smoothstep(radius,radius + smoothing + 0.0000001,d)), 1.0);
  }

          
            
  vec2 modulateScale(vec2 _st, vec4 _c0, float multiple, float offset) {
         vec2 xy = _st - vec2(0.5);
   xy*=(1.0/vec2(offset + multiple*_c0.r, offset + multiple*_c0.g));
   xy+=vec2(0.5);
   return xy;
  }

          
            
  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
         vec2 st = _st;
   float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
   float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   return vec4(r, g, b, 1.0);
  }

          
            
            vec4 _hout1_i01(vec2 st) {
              
         vec4 c = osc(st, 2., 0.1, 0.);
              return c
            }
          
          
            
            vec4 _hout1(vec2 st) {
              
         st = modulateScale(st, _hout1_i01(st), 0.4, 1.);
         
         vec4 c = shape(st, 5., 0.3, 0.01);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         
         vec4 c = voronoi(st, 10., 0.4, 0.3);
         c = mask(c, _hout1(st));
         c = mult(c, _hout2(st), 0.6);
    gl_FragColor = c;
  }
  