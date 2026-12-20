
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

          
            
  vec4 layer(vec4 _c0, vec4 _c1) {
         return vec4(mix(_c0.rgb, _c1.rgb, _c1.a), clamp(_c0.a + _c1.a, 0.0, 1.0));
  }

          
            
  vec4 osc(vec2 _st, float frequency, float sync, float offset) {
         vec2 st = _st;
   float r = sin((st.x-offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   float g = sin((st.x+time*sync)*frequency)*0.5 + 0.5;
   float b = sin((st.x+offset/frequency+time*sync)*frequency)*0.5  + 0.5;
   return vec4(r, g, b, 1.0);
  }

          
            float _luminance(vec3 rgb){
      const vec3 W = vec3(0.2125, 0.7154, 0.0721);
      return dot(rgb, W);
    }
          
            
  vec4 luma(vec4 _c0, float threshold, float tolerance) {
         float a = smoothstep(threshold-(tolerance+0.0000001), threshold+(tolerance+0.0000001), _luminance(_c0.rgb));
   return vec4(_c0.rgb*a, a);
  }

          
            
            vec4 _hout1(vec2 st) {
              
         
         vec4 c = osc(st, 30., 0.1, 0.);
         c = luma(c, 0.5, 0.1);
              return c
            }
          
          

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    
         
         vec4 c = src(st, tex0);
         c = layer(c, _hout1(st));
    gl_FragColor = c;
  }
  