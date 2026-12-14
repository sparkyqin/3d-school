import * as T from 'three';
import { dusk } from './daylight';

// Interior mapping for sealed upper bays only. Navigable rooms keep their real, transparent windows.
export type Bay = [number, number, number, number, number, number];
const plane = new T.PlaneGeometry();
const interior = new T.MeshBasicMaterial();
interior.onBeforeCompile = (shader) => {
  shader.uniforms.dusk = dusk;
  const common = 'varying vec2 pane; varying vec3 look; varying float variant;\n';
  shader.vertexShader =
    common +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
   #include <project_vertex>
   mat4 localToView=modelViewMatrix*instanceMatrix;
   vec3 eye=-mvPosition.xyz;
   look=vec3(dot(eye,normalize(localToView[0].xyz)),dot(eye,normalize(localToView[1].xyz)),dot(eye,normalize(localToView[2].xyz)));
   pane=uv;
   variant=fract(sin(dot(instanceMatrix[3].xyz+modelMatrix[3].xyz,vec3(1.77,5.91,2.43)))*453.7);`,
    );
  shader.fragmentShader =
    common +
    `uniform float dusk;
 float rect(vec2 uv,vec2 size){
   vec2 d=abs(uv)-size;
   return 1.-smoothstep(-.009,.009,max(d.x,d.y));
 }
 ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    vec3 eye=normalize(look);
    vec2 slope=-eye.xy/max(.06,eye.z);
    vec2 p=pane-.5;
    // Trace a ray into a unit room to the first ceiling, floor or wall.
    vec2 dist=(.575-sign(slope)*p)/max(vec2(.001),abs(slope));
    float depth=min(.86,min(dist.x,dist.y));
    vec2 hit=p+depth*slope;
    vec3 wall= mix(vec3(.39,.38,.31),vec3(.37,.50,.51),variant);
    if(depth>.859){
       if(variant>.71){
          vec2 shelf=hit-vec2(.06,.0);
          if(abs(shelf.x)<.33&&shelf.y<.32){
            wall=mix(vec3(.115,.07,.052),vec3(.33,.28,.23),fract(shelf.x*10.));
            if(fract(shelf.y*4.6)<.135||abs(shelf.x)>.302)wall=vec3(.07,.055,.04);
          }
       }else if(variant>.12){
       vec2 art=hit-vec2(variant*.46-.25,.11);
       wall=mix(wall,vec3(.125,.079,.052),rect(art,vec2(.206,.179)));
       wall=mix(wall,vec3(.67,.56,.36),rect(art,vec2(.18,.15)));
       wall=mix(wall,vec3(.16,.28,.26),rect(art+vec2(.0,.05),vec2(.18,.063+.024*sin(art.x*35.))));
       }
       if(hit.y<-.22)wall=vec3(.125,.078,.05)*(.85+.2*step(.92,fract(hit.x*6.)));
    }else if(dist.y<dist.x){
       wall=hit.y>0.?vec3(.72,.68,.55):vec3(.15,.088,.056);
       if(hit.y>0.)wall+=vec3(1.35,.94,.59)*rect(vec2(hit.x,depth-.45),vec2(.23,.045));
    }else wall*=.63;
    wall*=.56+.48*smoothstep(.0,.42,.66-abs(hit.x));
    vec2 curtain=p+slope*.038;
    float fold=.66+.19*cos(curtain.x*78.+.8*sin(curtain.y*4.))+.08*cos(curtain.x*159.);
    if(abs(curtain.x)>.45-.148*variant+.035*sin(5.*curtain.y))wall=fold*mix(vec3(.81,.61,.42),vec3(.32,.52,.51),variant);
    float lit=smoothstep(.22,.78,dusk)*step(.34,variant);
    vec3 daylight=mix(vec3(.24,.275,.31),vec3(.012,.019,.04),dusk);
    vec3 inside=wall*(daylight+lit*mix(vec3(1.45,.68,.23),vec3(.84,.75,.51),smoothstep(.54,.89,variant)));
    float glare=.058+.31*pow(1.-max(0.,eye.z),3.);
    vec3 sky=mix(vec3(.24,.33,.39),vec3(.67,.78,.93),smoothstep(-.04,.47,-eye.y));
    diffuseColor.rgb=(inside+sky*glare*(1.-dusk*.94))*(.58+.42*smoothstep(0.,.105,.50-max(abs(p.x),abs(p.y))));
 `,
    );
};
export function roomWindows(group: T.Group, bays: Bay[]) {
  if (!bays.length) return;
  const mesh = new T.InstancedMesh(plane, interior, bays.length),
    o = new T.Object3D();
  for (const [i, [x, y, z, w, h, yaw]] of bays.entries()) {
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.set(w, h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.name = 'recessed-bays';
  group.add(mesh);
}
