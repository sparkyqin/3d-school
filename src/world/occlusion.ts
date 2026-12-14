import * as T from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';

// Read the resolved scene depth instead of redrawing the city for an extra normal pass.
export function ambientOcclusion(
  composer: EffectComposer,
  camera: T.PerspectiveCamera,
  renderer: T.WebGLRenderer,
) {
  const pass = new ShaderPass({
    name: 'Corner occlusion',
    uniforms: {
      tDiffuse: { value: null },
      sceneDepth: { value: null },
      inverseProjection: { value: null },
      focal: { value: new T.Vector2() },
    },
    vertexShader: `varying vec2 vUv;
    void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D sceneDepth;
    uniform mat4 inverseProjection;
    uniform vec2 focal;
    varying vec2 vUv;
    vec3 pointAt(vec2 uv){
      vec4 p=inverseProjection*vec4(uv*2.-1.,texture2D(sceneDepth,uv).r*2.-1.,1.);
      return p.xyz/p.w;
    }
    void main(){
      vec4 color=texture2D(tDiffuse,vUv);
      vec3 p=pointAt(vUv);
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      if(-p.z>55.){gl_FragColor=color;return;}
      vec2 radius=focal*min(.135,.81/max(.5,-p.z));
      vec2 dir=vec2(.866,.5);
      float ao=0.;
      for(int i=0;i<16;i++){
        vec2 uv=vUv+radius*dir*((float(i)+1.5)/16.5);
        vec3 delta=pointAt(uv)-p;
        float d=length(delta);
        float facing=max(0.,dot(n,delta)/max(.001,d)-.115);
        ao+=facing*(1.-smoothstep(.08,1.02,d))*smoothstep(.002,.024,d);
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      color.rgb*=1.-min(.43,ao*.147)*(1.-smoothstep(28.,55.,-p.z));
      gl_FragColor=color;
    }`,
  });
  pass.material.depthTest = pass.material.depthWrite = false;
  composer.addPass(pass);
  function configure(high: boolean, samples: number) {
    pass.enabled = high && renderer.capabilities.isWebGL2;
    for (const target of [composer.renderTarget1, composer.renderTarget2]) {
      if (target.samples === samples && Boolean(target.depthTexture) === pass.enabled) continue;
      target.dispose();
      target.samples = samples;
      target.depthTexture = pass.enabled
        ? new T.DepthTexture(target.width, target.height, T.UnsignedIntType)
        : null;
    }
    composer.setPixelRatio(renderer.getPixelRatio());
  }
  return {
    configure,
    draw() {
      if (pass.enabled) {
        pass.uniforms.sceneDepth.value = composer.readBuffer.depthTexture;
        pass.uniforms.inverseProjection.value = camera.projectionMatrixInverse;
        const m = camera.projectionMatrix.elements;
        pass.uniforms.focal.value.set(0.5 * m[0], 0.5 * m[5]);
      }
      composer.render();
    },
  };
}
