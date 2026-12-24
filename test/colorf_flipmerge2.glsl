
  precision xxx float;

  uniform sampler2D tex_0;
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

  vec4 blend(vec4 _c0, vec4 _c1, float amount) {
    return _c0*(1.0-amount)+_c1*amount;
  }

  vec4 src(vec2 _st, sampler2D tex) {
    //  vec2 uv = gl_FragCoord.xy/vec2(1280., 720.);
    return texture2D(tex, fract(_st));
  }

  vec2 scale(vec2 _st, float amount, float xMult, float yMult, float offsetX, float offsetY) {
    vec2 xy = _st - vec2(offsetX, offsetY);
    xy*=(1.0/vec2(amount*xMult, amount*yMult));
    xy+=vec2(offsetX, offsetY);
    return xy;
  }

  vec4 blend_0(vec2 st) {
    return blend(shape(st,3.,0.3,0.01),src(st,tex_0),0.5);
  }

  vec4 flipMerge_0(vec2 _st) {
    #define CF blend_0

    vec4 c0 = CF(_st);
    vec4 c1 = CF(vec2(1.0-_st.x, _st.y));
    return (c0+c1)/2.0;
    #undef CF
  }

  void main () {
    vec2 st = gl_FragCoord.xy/resolution.xy;

    gl_FragColor = flipMerge_0(scale(st,2.,1.,1.,0.5,0.5));
  }