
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

          
            
  vec2 scale(vec2 _st, float amount, float xMult, float yMult, float offsetX, float offsetY) {
         vec2 xy = _st - vec2(offsetX, offsetY);
   xy*=(1.0/vec2(amount*xMult, amount*yMult));
   xy+=vec2(offsetX, offsetY);
   return xy;
   
  }

          
            
  vec2 modulateScale(vec2 _st, vec4 _c0, float multiple, float offset) {
         vec2 xy = _st - vec2(0.5);
   xy*=(1.0/vec2(offset + multiple*_c0.r, offset + multiple*_c0.g));
   xy+=vec2(0.5);
   return xy;
  }

          
            
  vec2 scrollX(vec2 _st, float scrollX, float speed) {
         _st.x += scrollX + time*speed;
   return fract(_st);
  }

          
            
  vec4 add(vec4 _c0, vec4 _c1, float amount) {
         return (_c0+_c1)*amount + _c0*(1.0-amount);
  }

          
            
  vec4 solid(vec2 _st, float r, float g, float b, float a) {
         return vec4(r, g, b, a);
  }

          
            
            vec4 _hout4(vec2 st) {
              
         vec4 c = solid(st, 0.2, 0., 0.4, 1.);
              return c
            }
          
          
            
  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
         vec2 st = _st;
   float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
   float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   return vec4(r, g, b, 1.0);
  }

          
            
            vec4 _hout2(vec2 st) {
              
         vec4 c = osc(st, 2., 0.1, 0.);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         st = scrollX(st, 0.1, 0.);
         
         st = modulateScale(st, _hout2(st), 0.5, 1.);
         
         st = scale(st, 1.5, 1., 1., 0.5, 0.5);
         
         vec4 c = voronoi(st, 10., 0.3, 0.3);
         c = add(c, _hout4(st), 0.8);
    gl_FragColor = c;
  }
  