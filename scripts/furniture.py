"""Run blender -b -t 2 -P scripts/furniture.py in the project root. Urban set in scene units."""
import bpy as b, math, os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
def paint(name, color, metal=0, rough=.5):
    m=b.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.roughness=rough
    m.metallic=metal
    return m
wood=paint('Oak',(.54,.26,.104))
iron=paint('Enamel',(.035,.062,.064),.5,.33)
cloth=paint('Sage',(.072,.19,.151),0,.82)
white=paint('Porcelain',(.92,.85,.71),0,.24)
brown=paint('Espresso',(.069,.022,.009))
brass=paint('Brass',(.79,.47,.17),.72,.27)
def part(m,bevel=0):
    o=b.context.object
    o.data.materials.append(m)
    if bevel:
        b.ops.object.transform_apply(location=False,rotation=False,scale=True)
        v=o.modifiers.new('Edge','BEVEL')
        v.width=bevel
        v.segments=2
        v.harden_normals=True
        b.ops.object.modifier_apply(modifier=v.name)
    return o
def box(m,p,size,r=.022):
    b.ops.mesh.primitive_cube_add(size=1,location=p)
    b.context.object.dimensions=size
    return part(m,r)
def post(m,a,c,r,top=None,n=10):
    v=Vector(c)-Vector(a)
    b.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=top or r,depth=v.length,location=Vector(a)+v*.5)
    o=part(m)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return o
def ring(m,p,r,t,angle=0):
    b.ops.mesh.primitive_torus_add(location=p,major_radius=r,minor_radius=t,major_segments=20,minor_segments=6,rotation=(angle,0,0))
    part(m)
def save(name):
    b.ops.object.select_all(action='SELECT')
    b.ops.object.join()
    b.ops.object.transform_apply(location=True,rotation=True,scale=True)
    b.context.object.name=name
    b.ops.export_scene.gltf(filepath=os.path.abspath('src/assets/'+name+'.glb'),export_format='GLB',export_texcoords=False,export_tangents=False)
    b.ops.object.delete()
post(iron,(0,0,0),(0,0,.12),.65,.53,24)
post(iron,(0,0,.1),(0,0,1.48),.118)
for h in [.16,1.37]:ring(brass,(0,0,h),.12,.025)
post(wood,(0,0,1.47),(0,0,1.59),1.06,1.06,36)
ring(brass,(0,0,1.5),1.06,.024)
for s in [-1,1]:
    y=s*1.43
    for x in [-1,1]:
        for t in [-1,1]:
            post(iron,(x*.49,y+t*.46,0),(x*.365,y+t*.34,.93),.032,.049)
        post(wood,(x*.38,y+s*.33,.85),(x*.43,y+s*.48,1.97),.047)
    box(wood,(0,y,.84),(1,.92,.11),.045)
    box(cloth,(0,y,.942),(.99,.9,.14),.065)
    for h in [1.55,1.84]:
        for i in range(-2,3):
            o=box(wood,(i*.211,y+s*(.52-.017*i*i),h),(.227,.088,.23),.025)
            o.rotation_euler.z=-s*i*.16
    x=s*.27
    y=s*.57
    post(white,(x,y,1.59),(x,y,1.63),.235,.263,20)
    post(white,(x,y,1.63),(x,y,1.86),.107,.174,20)
    post(brown,(x,y,1.86),(x,y,1.866),.157,.157,20)
    ring(white,(x,y,1.86),.168,.012)
    ring(white,(x+s*.186,y,1.75),.076,.021,math.pi/2)
save('bistro')
# Shared two-seat desk, two bent steel frames and book trays.
box(wood,(0,0,1.78),(3.34,1.4,.135),.056)
for s in [-1,1]:
    x=s*.81
    box(iron,(x,0,1.32),(1.52,1,.065))
    box(iron,(x,-.49,1.5),(1.52,.07,.38))
    for t in [-1,1]:
        xx=x+t*.69
        post(iron,(xx,-.52,.076),(xx,.52,.076),.061)
        post(iron,(xx,0,.08),(xx,0,1.72),.058)
        post(brass,(xx,0,.7),(xx,0,1),.063)
        for v in [-1,1]:
            post(iron,(x+t*.445,1.14+v*.435,0),(x+t*.389,1.14+v*.36,.93),.044)
        post(iron,(x+t*.389,1.5,.91),(x+t*.389,1.64,1.99),.041)
    box(wood,(x,1.14,.946),(1.04,.92,.115),.052)
    box(cloth,(x,1.565,1.81),(1.08,.097,.51),.044).rotation_euler.x=-.12
    box(cloth,(x,.025,1.87),(.8,.95,.045),.013)
    box(white,(x,.025,1.908),(.76,.92,.04),.01)
    box(cloth,(x,.025,1.94),(.77,.93,.028),.009)
    box(white,(x,-.19,1.957),(.45,.16,.01),0)
    post(brass,(x+.49,-.35,1.873),(x+.57,.35,1.873),.024,None,6)
save('classroom')
im=b.data.images.load(os.path.join(b.utils.system_resource('DATAFILES',path='studiolights/world'),'city.exr'))
im.scale(256,128)
im.filepath_raw=os.path.abspath('src/assets/city.hdr')
im.file_format='HDR'
im.save()
