# photoreal iced latte, Blender Cycles.  python3 latte.py out.png width samples [t 0..1]
import bpy,math,random,sys,time
from mathutils import Vector,noise
out,W,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);T=float(sys.argv[4]) if len(sys.argv)>4 else .5
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;random.seed(4)
def mat(n,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    for a,v in k.items():b.inputs[a.replace('_',' ')].default_value=v
    return m,m.node_tree,b
def mesh(n,v,f,m,smooth=True):
    me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(m)
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def lathe(n,p,m,seg=128):
    v=[];f=[];idx=[]
    for r,z in p:
        if r<1e-6:idx.append([len(v)]*seg);v.append((0,0,z))
        else:
            idx.append(list(range(len(v),len(v)+seg)));v+=[(r*math.cos(a*math.tau/seg),r*math.sin(a*math.tau/seg),z) for a in range(seg)]
    for A,B in zip(idx,idx[1:]):
        for i in range(seg):
            q=[A[i],A[(i+1)%seg],B[(i+1)%seg],B[i]];q=list(dict.fromkeys(q))
            if len(q)>2:f.append(q)
    return mesh(n,v,f,m)
H=1.35;ri=lambda z:.375+.085*(max(0,z)/H)**.9;ro=lambda z:ri(z)+.028
def arc(cx,cz,r,a0,a1,n):return[(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cz+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
glass,_,_=mat('glass',Base_Color=(1,1,1,1),Roughness=0,IOR=1.5,Transmission_Weight=1)
B=.09 # thick base
outer=[(0,0),(ro(0)-.05,0)]+arc(ro(0)-.045,.045,.045,-90,0,8)+[(ro(z*H/24),z*H/24) for z in range(2,25)]
rim=[(ri(H)+.014+.014*math.cos(a*math.pi/8),H+.014*math.sin(a*math.pi/8)) for a in range(1,8)]
inner=[(ri(B+.05+(H-B-.05)*z/24),B+.05+(H-B-.05)*z/24) for z in range(24,-1,-1)]+arc(ri(B)-.05,B+.05,.05,0,-90,8)[1:]+[(0,B)]
lathe('glass',outer+rim+inner,glass)
# liquid slightly overlaps the inner wall so there is no air gap
LV=1.04;e=.0015
liq,nt,b=mat('latte',Roughness=.12,IOR=1.35,Subsurface_Weight=.35,Subsurface_Scale=.03);b.inputs['Subsurface Radius'].default_value=(1,.5,.25);N=nt.nodes;K=nt.links.new
tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(3.1,3.1,1.25);mp.inputs['Location'].default_value=(1.7,.4,-.15*T);K(tc.outputs['Object'],mp.inputs[0])
n1=N.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=1.3;n1.inputs['Detail'].default_value=7;n1.inputs['Roughness'].default_value=.52;n1.inputs['Distortion'].default_value=1.5;K(mp.outputs[0],n1.inputs['Vector'])
sx=N.new('ShaderNodeSeparateXYZ');K(tc.outputs['Object'],sx.inputs[0])
ad=N.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';K(n1.outputs[0],ad.inputs[0]);ad.inputs[1].default_value=1.15;K(sx.outputs['Z'],ad.inputs[2])
mr=N.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.72;mr.inputs['From Max'].default_value=1.62;K(ad.outputs[0],mr.inputs[0])
cr=N.new('ShaderNodeValToRGB');el=cr.color_ramp.elements;el[0].position=.12;el[0].color=(.80,.60,.40,1);el[1].position=1;el[1].color=(.022,.007,.0025,1)
for p,c in((.34,(.58,.34,.17,1)),(.55,(.27,.115,.042,1)),(.76,(.075,.024,.008,1))):x=el.new(p);x.color=c
K(mr.outputs[0],cr.inputs[0]);K(cr.outputs[0],b.inputs['Base Color'])
lp=[(0,B-e)]+arc(ri(B)-.05,B+.05,.05+e,-90,0,8)+[(ri(B+.05+(LV-B-.05)*z/24)+e,B+.05+(LV-B-.05)*z/24) for z in range(1,25)]+[(ri(LV)-.006,LV-.006),(ri(LV)-.02,LV-.010),(0,LV-.011)]
lathe('liquid',lp,liq)
# ice
ice,nt,b=mat('ice',Base_Color=(.97,.99,1,1),Roughness=.04,IOR=1.31,Transmission_Weight=1);N=nt.nodes
no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=9;bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.22;bu.inputs['Distance'].default_value=.02;nt.links.new(no.outputs[0],bu.inputs['Height']);nt.links.new(bu.outputs[0],b.inputs['Normal'])
for k,(x,y,z,s,r) in enumerate([(-.17,-.15,LV+.03,.27,(.3,.2,.5)),(.16,-.17,LV+.015,.25,(-.25,.35,1.1)),(.02,.17,LV+.05,.27,(.5,-.3,.2)),(-.02,-.02,LV+.215,.25,(.7,.5,.9))]):
    bpy.ops.mesh.primitive_cube_add(size=s,location=(x,y,z+.006*math.sin(T*6.28+k*2)),rotation=r);o=bpy.context.object;o.data.materials.append(ice)
    m=o.modifiers.new('b','BEVEL');m.width=.035;m.segments=4;m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=2
    bpy.ops.object.convert(target='MESH')
    for v in o.data.vertices:v.co+=v.normal*noise.noise(v.co*9+Vector((k*5,0,0)))*.014
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
# condensation
water,_,_=mat('water',Base_Color=(1,1,1,1),Roughness=0,IOR=1.33,Transmission_Weight=1)
bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1);ds=bpy.context.object;ds.data.materials.append(water);ds.data.polygons.foreach_set('use_smooth',[True]*len(ds.data.polygons));dm=ds.data;bpy.data.objects.remove(ds)
pl=[]
tries=0
while len(pl)<1500 and tries<40000:
    tries+=1;a=random.uniform(0,math.tau);z=.07+random.random()**.9*(LV-.02);s=.0022+random.random()**7*.0115
    p=Vector((ro(z)*math.cos(a),ro(z)*math.sin(a),z))
    if any((p-q).length<(s+t)*1.15 for q,t in pl):continue
    pl.append((p,s));o=bpy.data.objects.new('d',dm);sc.collection.objects.link(o);o.location=p;o.rotation_euler=(0,0,a);o.scale=(s*.5,s*random.uniform(.9,1.1),s*random.uniform(1,1.35))
# table: honed plaster/stone
tab,nt,b=mat('table',Roughness=.42);N=nt.nodes;K=nt.links.new
tc=N.new('ShaderNodeTexCoord');a1=N.new('ShaderNodeTexNoise');a1.inputs['Scale'].default_value=1.6;a1.inputs['Detail'].default_value=9;a1.inputs['Roughness'].default_value=.65;K(tc.outputs['Object'],a1.inputs[0])
c=N.new('ShaderNodeValToRGB');c.color_ramp.elements[0].position=.3;c.color_ramp.elements[0].color=(.20,.155,.12,1);c.color_ramp.elements[1].position=.72;c.color_ramp.elements[1].color=(.36,.30,.245,1);K(a1.outputs[0],c.inputs[0]);K(c.outputs[0],b.inputs['Base Color'])
a2=N.new('ShaderNodeTexNoise');a2.inputs['Scale'].default_value=60;a2.inputs['Detail'].default_value=6;K(tc.outputs['Object'],a2.inputs[0]);bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.12;bu.inputs['Distance'].default_value=.01;K(a2.outputs[0],bu.inputs['Height']);K(bu.outputs[0],b.inputs['Normal'])
rr=N.new('ShaderNodeMapRange');rr.inputs['To Min'].default_value=.3;rr.inputs['To Max'].default_value=.55;K(a1.outputs[0],rr.inputs[0]);K(rr.outputs[0],b.inputs['Roughness'])
mesh('table',[(-8,-6,0),(8,-6,0),(8,2.2,0),(-8,2.2,0),(8,2.2,-.3),(-8,2.2,-.3)],[(0,1,2,3),(3,2,4,5)],tab,False)
wall,nt,b=mat('wall',Base_Color=(.40,.27,.185,1),Roughness=.9);mesh('wall',[(-9,4.4,-3),(9,4.4,-3),(9,4.4,8),(-9,4.4,8)],[(0,1,2,3)],wall,False)
# beans
bean,nt,b=mat('bean',Base_Color=(.05,.019,.008,1),Roughness=.36,Coat_Weight=.25,Coat_Roughness=.3);N=nt.nodes;no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=30;no.inputs['Detail'].default_value=4;bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.18;bu.inputs['Distance'].default_value=.01;nt.links.new(no.outputs[0],bu.inputs['Height']);nt.links.new(bu.outputs[0],b.inputs['Normal'])
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=1);bo=bpy.context.object
for v in bo.data.vertices:
    x,y,z=v.co;g=math.exp(-((x-.09*math.sin(y*3))/.10)**2)*.34*max(0,z) if z>0 else 0;v.co=(x*.70,y,(z*.40 if z>0 else z*.60)-g)
bo.data.polygons.foreach_set('use_smooth',[True]*len(bo.data.polygons));bo.data.materials.append(bean);bm=bo.data;bpy.data.objects.remove(bo)
for x,y,rz,up in[(-.72,-.42,.4,1),(-.60,-.60,1.9,0),(-.86,-.62,2.6,1),(.70,-.52,1.1,1),(.86,-.32,.2,0),(.62,-.72,2.4,1),(-1.0,-.25,1.2,1),(1.02,-.62,.7,1),(-.45,-.82,.9,1),(1.15,.3,2,1),(-1.25,.2,.6,0)]:
    o=bpy.data.objects.new('bean',bm);sc.collection.objects.link(o);s=random.uniform(.062,.072);o.scale=(s,s,s);o.location=(x,y,s*(.58 if up else .42));o.rotation_euler=(random.uniform(-.12,.12)+(0 if up else math.pi),random.uniform(-.15,.15),rz)
# light: low sun through a window frame + soft sky
def light(t,loc,tgt,en,col,**k):
    l=bpy.data.lights.new(t,t);l.energy=en;l.color=col
    for a,v in k.items():setattr(l,a,v)
    o=bpy.data.objects.new(t,l);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
sun=Vector((-5.2,.9,3.9));light('SUN',sun,(0,.2,.4),5.5,(1,.80,.58),angle=.014)
light('AREA',(-3.2,.6,2.4),(0,0,.7),95,(1,.93,.85),shape='RECTANGLE',size=1.6,size_y=2.6)
light('AREA',(2.8,-2.6,2.2),(0,0,.7),22,(.85,.92,1),shape='RECTANGLE',size=2,size_y=2.5)
light('AREA',(1.6,3.4,2.2),(0,0,.8),45,(1,.82,.62),shape='RECTANGLE',size=.7,size_y=2.2)
fr,_,_=mat('frame',Base_Color=(.1,.1,.1,1));d=(sun-Vector((0,.2,.4))).normalized();u=d.cross(Vector((0,0,1))).normalized();w=u.cross(d);c0=Vector((0,.2,.4))+d*4.2
def bar(a0,a1,b0,b1):mesh('bar',[tuple(c0+u*a+w*q) for a,q in((a0,b0),(a1,b0),(a1,b1),(a0,b1))],[(0,1,2,3)],fr,False)
bar(-6,-1.7,-6,6);bar(2.0,7,-6,6);bar(-1.7,2.0,1.9,6);bar(-1.7,2.0,-6,-1.3);bar(.62,.74,-1.3,1.9);bar(-1.7,2.0,.95,1.06)
w0=bpy.data.worlds.new('w');sc.world=w0;w0.use_nodes=True;bg=next(x for x in w0.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.55,.62,.75,1);bg.inputs[1].default_value=.22
# camera
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);sc.collection.objects.link(cam);sc.camera=cam;a=math.radians(-6+12*T);R=5.6-.5*T
cam.location=(math.sin(a)*R,-math.cos(a)*R,1.62);cam.rotation_euler=(Vector((0,0,.72))-cam.location).to_track_quat('-Z','Y').to_euler();cd.lens=62;cd.sensor_fit='VERTICAL';cd.sensor_height=36
cd.dof.use_dof=True;cd.dof.focus_distance=R-.42;cd.dof.aperture_fstop=.30
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=16;cy.transmission_bounces=16;cy.transparent_max_bounces=8;cy.sample_clamp_indirect=6;cy.caustics_refractive=True;cy.blur_glossy=.6
sc.render.resolution_x=W;sc.render.resolution_y=W*16//9;sc.view_settings.view_transform='AgX'
for l in('AgX - Medium High Contrast','Medium High Contrast'):
    try:sc.view_settings.look=l;break
    except TypeError:pass
sc.view_settings.exposure=.55;sc.render.filepath=out;t=time.time();bpy.ops.render.render(write_still=True);print('SECONDS',round(time.time()-t,1))
