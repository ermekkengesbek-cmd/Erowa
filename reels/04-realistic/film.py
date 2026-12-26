# iced latte film, Blender Cycles.  python3 film.py A|B|C width samples frames(e.g. 0,5,10 or 0-62)
import bpy,math,random,sys,time
from mathutils import Vector,noise
import os,numpy as np
SHOT,W,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);HERE=os.path.dirname(os.path.abspath(__file__));LEN=dict(A=62,B=86,C=68)[SHOT]
FR=range(*map(int,sys.argv[4].split('-'))) if '-' in sys.argv[4] else [int(v) for v in sys.argv[4].split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;random.seed(4)
def mat(n,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    for a,v in k.items():b.inputs[a.replace('_',' ')].default_value=v
    return m,m.node_tree,b
def clear(nt,b,tint):
    # let light through the glass (shadow rays see tinted transparency instead of a solid)
    N=nt.nodes;o=next(x for x in N if x.type=='OUTPUT_MATERIAL');lp=N.new('ShaderNodeLightPath');tr=N.new('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(tint,tint,tint,1);mx=N.new('ShaderNodeMixShader')
    an=N.new('ShaderNodeMath');an.operation='MAXIMUM';nt.links.new(lp.outputs['Is Shadow Ray'],an.inputs[0]);nt.links.new(lp.outputs['Is Diffuse Ray'],an.inputs[1]);nt.links.new(an.outputs[0],mx.inputs[0]);nt.links.new(b.outputs[0],mx.inputs[1]);nt.links.new(tr.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],o.inputs[0])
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
glass,nt,b=mat('glass',Base_Color=(1,1,1,1),Roughness=0,IOR=1.5,Transmission_Weight=1);clear(nt,b,.88)
B=.09 # thick base
outer=[(0,.003),(ro(0)-.05,.003)]+arc(ro(0)-.045,.045,.045,-90,0,8)+[(ro(z*H/24),z*H/24) for z in range(2,25)]
rim=[(ri(H)+.014+.014*math.cos(a*math.pi/8),H+.014*math.sin(a*math.pi/8)) for a in range(1,8)]
inner=[(ri(B+.05+(H-B-.05)*z/24),B+.05+(H-B-.05)*z/24) for z in range(24,-1,-1)]+arc(ri(B)-.05,B+.05,.05,0,-90,8)[1:]+[(0,B)]
lathe('glass',outer+rim+inner,glass)
LV=1.04;e=.0015
smooth=lambda q:(lambda q:q*q*(3-2*q))(min(1,max(0,q)))
def level(f):return .70+(LV-.70)*smooth(f/84) if SHOT=='B' else LV
if SHOT!='A':
    liq,nt,b=mat('latte',Roughness=.12,IOR=1.35,Subsurface_Weight=.35,Subsurface_Scale=.03);b.inputs['Subsurface Radius'].default_value=(1,.5,.25);N=nt.nodes;K=nt.links.new
    def math_(op,a,c):
        n=N.new('ShaderNodeMath');n.operation=op
        for i,v in enumerate((a,c)):
            if hasattr(v,'links'):K(v,n.inputs[i])
            else:n.inputs[i].default_value=v
        return n.outputs[0]
    tc=N.new('ShaderNodeTexCoord');sx=N.new('ShaderNodeSeparateXYZ');K(tc.outputs['Object'],sx.inputs[0])
    ang=math_('ADD',math_('DIVIDE',math_('ARCTAN2',sx.outputs[0],math_('MULTIPLY',sx.outputs[1],-1.0)),math.tau),.5)
    zn=N.new('ShaderNodeMapRange');zn.inputs['From Min'].default_value=B;K(sx.outputs[2],zn.inputs[0])
    cb=N.new('ShaderNodeCombineXYZ');K(ang,cb.inputs[0]);K(zn.outputs[0],cb.inputs[1])
    im=N.new('ShaderNodeTexImage');im.extension='EXTEND';im.interpolation='Cubic';K(cb.outputs[0],im.inputs[0])
    cr=N.new('ShaderNodeValToRGB');el=cr.color_ramp.elements;el[0].position=0;el[0].color=(.022,.007,.0025,1);el[1].position=.92;el[1].color=(.82,.63,.43,1)
    for p,c in((.12,(.075,.024,.008,1)),(.32,(.27,.115,.042,1)),(.58,(.58,.34,.17,1))):x=el.new(p);x.color=c
    K(im.outputs[0],cr.inputs[0]);K(cr.outputs[0],b.inputs['Base Color'])
    def lprof(L):return [(0,B-e)]+arc(ri(B)-.05,B+.05,.05+e,-90,0,8)+[(ri(B+.05+(L-B-.05)*z/24)+e,B+.05+(L-B-.05)*z/24) for z in range(1,25)]+[(ri(L)-.006,L-.006),(ri(L)-.02,L-.010),(0,L-.011)]
    LO=lathe('liquid',lprof(LV),liq);cur=[None]
    def set_liquid(f):
        L=level(f);P=lprof(L);co=[]
        for r_,z_ in P:
            co+=[(0,0,z_)] if r_<1e-6 else [(r_*math.cos(a*math.tau/128),r_*math.sin(a*math.tau/128),z_) for a in range(128)]
        LO.data.vertices.foreach_set('co',np.array(co,np.float32).ravel());LO.data.update();zn.inputs['From Max'].default_value=L
        p2=f"{HERE}/cache/milk/{f:04d}.png"
        if SHOT=='C': # half-speed swirl: blend neighbouring simulation frames
            from PIL import Image
            u=85+f*.42;i0=int(u);q=[np.asarray(Image.open(f"{HERE}/cache/milk/{j:04d}.png")).astype(np.float32) for j in(i0,i0+1)];p2=f"{HERE}/cache/swirl.png";Image.fromarray((q[0]+(q[1]-q[0])*(u-i0)).astype(np.uint16)).save(p2)
        i2=bpy.data.images.load(p2);i2.colorspace_settings.name='Non-Color';im.image=i2
        if cur[0]:bpy.data.images.remove(cur[0])
        cur[0]=i2
# ice
ice,nt,b=mat('ice',Base_Color=(.97,.99,1,1),Roughness=.04,IOR=1.31,Transmission_Weight=1);N=nt.nodes
no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=9;tco=N.new('ShaderNodeTexCoord');nt.links.new(tco.outputs['Object'],no.inputs[0]);bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.22;bu.inputs['Distance'].default_value=.02;nt.links.new(no.outputs[0],bu.inputs['Height']);nt.links.new(bu.outputs[0],b.inputs['Normal']);clear(nt,b,.8)
def cube(k,s,loc,rot):
    bpy.ops.mesh.primitive_cube_add(size=s,location=loc,rotation=rot);o=bpy.context.object;o.data.materials.append(ice)
    m=o.modifiers.new('b','BEVEL');m.width=.035;m.segments=4;m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=2
    bpy.ops.object.convert(target='MESH')
    for v in o.data.vertices:v.co+=v.normal*noise.noise(v.co*9+Vector((k*5,0,0)))*.014
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));return o
FL=[(-.17,-.15,.03,.27,(.3,.2,.5)),(.16,-.17,.015,.25,(-.25,.35,1.1)),(.02,.17,.05,.27,(.5,-.3,.2)),(-.02,-.02,.215,.25,(.7,.5,.9))]
ICE=[]
if SHOT=='A':
    # rigid bodies: cubes drop into the empty glass (slow-motion gravity)
    bpy.ops.rigidbody.world_add();rw=sc.rigidbody_world;rw.substeps_per_frame=60;rw.solver_iterations=40;rw.point_cache.frame_end=LEN+40;sc.gravity=(0,0,-20)
    hull=[(ri(z)-.004,z) for z in [B+.05+(H-B-.05)*i/12 for i in range(13)]]
    col=lathe('collider',[(0,B)]+[(ri(B)-.05,B)]+hull+[(.47,3.2),(.9,3.2),(.9,-.2),(0,-.2)],glass,48);col.hide_render=True
    bpy.context.view_layer.objects.active=col;bpy.ops.rigidbody.object_add();rb=col.rigid_body;rb.type='PASSIVE';rb.collision_shape='MESH';rb.use_margin=True;rb.collision_margin=.001;rb.friction=.12;rb.restitution=.25
    for k,(x,y,z,s) in enumerate([(-.09,-.06,1.75,.27),(.10,.04,2.9,.26),(-.05,.07,3.3,.27),(.08,-.08,3.7,.25),(-.04,-.02,4.1,.26),(.05,.05,4.5,.25)]):
        o=cube(k,s,(x,y,z),(k*.7+.3,k*1.1,k*.5));bpy.ops.rigidbody.object_add();rb=o.rigid_body;rb.collision_shape='CONVEX_HULL';rb.mass=1;rb.friction=.12;rb.restitution=.28;rb.use_margin=True;rb.collision_margin=.001;rb.linear_damping=.05;ICE.append(o)
        if k:
            rb.kinematic=True;rb.keyframe_insert('kinematic',frame=1);rb.kinematic=False;rb.keyframe_insert('kinematic',frame=[0,3,9,15,22,28][k])
else:
    for k,(x,y,z,s,r) in enumerate(FL):ICE.append(cube(k,s,(x,y,LV+z),r))
def set_ice(f):
    t=(f+(86 if SHOT=='C' else 0))/24;L=level(f)
    for k,(o,(x,y,z,s,r)) in enumerate(zip(ICE,FL)):
        a=1 if SHOT=='B' else math.exp(-f/40);o.location=(x+.012*a*math.sin(t*2.1+k),y+.01*a*math.cos(t*1.7+k*2),L+z+.010*a*math.sin(t*3.1+k*2));o.rotation_euler=(r[0]+.05*a*math.sin(t*1.9+k),r[1]+.05*a*math.cos(t*2.3+k),r[2]+.05*t)
# condensation (cold glass: only once there is a cold drink in it)
if SHOT!='A':
    water,nt,b=mat('water',Base_Color=(1,1,1,1),Roughness=0,IOR=1.33,Transmission_Weight=1);clear(nt,b,.95)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1);ds=bpy.context.object;ds.data.materials.append(water);ds.data.polygons.foreach_set('use_smooth',[True]*len(ds.data.polygons));dm=ds.data;bpy.data.objects.remove(ds)
    pl=[]
    tries=0
    while len(pl)<1500 and tries<40000:
        tries+=1;a=random.uniform(0,math.tau);z=.07+random.random()**.9*(LV-.02);s=.0022+random.random()**7*.0115
        p=Vector((ro(z)*math.cos(a),ro(z)*math.sin(a),z))
        if any((p-q).length<(s+t)*1.15 for q,t in pl):continue
        pl.append((p,s));o=bpy.data.objects.new('d',dm);sc.collection.objects.link(o);o.location=p;o.rotation_euler=(0,0,a);o.scale=(s*.5,s*random.uniform(.9,1.1),s*random.uniform(1,1.35))
    if SHOT=='B': # poured milk stream
        mk,nt,b=mat('milk',Base_Color=(.86,.78,.66,1),Roughness=.25,Subsurface_Weight=.4,Subsurface_Scale=.04)
        ST=lathe('stream',[(.05-.016*i/40,3.2-2.6*i/40) for i in range(41)],mk,32)
        def set_stream(f):
            on=f<85;ST.hide_render=not on
            if not on:return
            L=level(f);top=3.2 if f<76 else 3.2-((f-76)/9)**1.4*(3.2-L);bot=max(L-.02,3.2-(f+1)*.62) if f<4 else L-.02
            if top<=bot+.02:ST.hide_render=True;return
            co=[]
            for i in range(41):
                q=i/40;z=top+(bot-top)*q;r_=(.034-.010*(3.2-z)/2.4)*(math.sqrt(min(1,(top-z)/.35+.0004)) if f>=76 else 1)*(1+.10*math.sin(z*9+f*1.9)+.05*math.sin(z*23+f*3.1))*(1+.9*max(0,1-(z-L)/.05)**2 if bot<L else 1)
                cx=.09+.03*math.sin(f*.13)+.008*math.sin(z*4+f*.6);cy=-.29+.02*math.cos(f*.19)
                co+=[(cx+r_*math.cos(a*math.tau/32),cy+r_*math.sin(a*math.tau/32),z) for a in range(32)]
            ST.data.vertices.foreach_set('co',np.array(co,np.float32).ravel());ST.data.update()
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
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);sc.collection.objects.link(cam);sc.camera=cam;cd.sensor_fit='VERTICAL';cd.sensor_height=36;cd.dof.use_dof=True
def set_cam(f):
    q=f/LEN
    if SHOT=='A':a,R,h,tz,L,fs=-9+5*q,5.5-.15*q,1.45,.80,60,.34
    elif SHOT=='B':a,R,h,tz,L,fs=4+7*q,4.7-.25*q,1.22,.70,78,.42
    else:
        k=1-(1-q)**2;a,R,h,tz,L,fs=-8+7*k,5.1+.6*k,1.55+.07*k,.80+.02*k,60,.32
    a=math.radians(a);cam.location=(math.sin(a)*R,-math.cos(a)*R,h);cam.rotation_euler=(Vector((0,0,tz))-cam.location).to_track_quat('-Z','Y').to_euler();cd.lens=L;cd.dof.focus_distance=R-.42;cd.dof.aperture_fstop=fs
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.04;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=12;cy.transmission_bounces=12;cy.diffuse_bounces=3;cy.glossy_bounces=4;cy.sample_clamp_indirect=4;cy.caustics_refractive=False;cy.caustics_reflective=False;cy.blur_glossy=.8
sc.render.use_persistent_data=True;sc.render.fps=24;sc.render.resolution_x=W;sc.render.resolution_y=W*16//9;sc.view_settings.view_transform='AgX'
for l in('AgX - Medium High Contrast','Medium High Contrast'):
    try:sc.view_settings.look=l;break
    except TypeError:pass
sc.view_settings.exposure=.55;sc.render.image_settings.file_format='PNG'
D=f'{HERE}/cache/{SHOT}{W}';os.makedirs(D,exist_ok=True)
if SHOT=='A':
    sc.frame_start,sc.frame_end=1,LEN+4
    path=[]
    for f in range(1,LEN+5):
        sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();path.append([o.evaluated_get(dg).matrix_world.copy() for o in ICE])
    print('ICE END',[tuple(round(v,2) for v in m.translation) for m in path[-1]])
    hits=[] # sudden velocity changes = knocks, for the sound design
    for i in range(len(ICE)):
        for f in range(2,len(path)):
            v0=path[f-1][i].translation-path[f-2][i].translation;v1=path[f][i].translation-path[f-1][i].translation;j=(v1-v0-Vector((0,0,-20/576))).length
            if j>.045 and path[f][i].translation.z<1.6:hits.append((round((f-.5)/24,3),round(j,3),round(path[f][i].translation.x,2)))
    import json;json.dump(sorted(hits),open(f'{HERE}/hits.json','w'));print('HITS',len(hits))
    bpy.ops.rigidbody.world_remove()
    for i,o in enumerate(ICE):
        o.rotation_mode='QUATERNION';pq=None
        for f,ms in enumerate(path):
            m=ms[i];qn=m.to_quaternion()
            if pq and qn.dot(pq)<0:qn.negate()
            pq=qn;o.location=m.translation;o.rotation_quaternion=qn;o.keyframe_insert('location',frame=f+1);o.keyframe_insert('rotation_quaternion',frame=f+1)
    sc.render.use_motion_blur=True;sc.render.motion_blur_shutter=.45
for f in FR:
    p=f'{D}/{f:04d}.png'
    if os.path.exists(p) and '-' in sys.argv[4]:continue
    t=time.time()
    if SHOT=='A':sc.frame_set(f+1)
    else:
        set_liquid(f);set_ice(f)
        if SHOT=='B':set_stream(f)
    set_cam(f);sc.render.filepath=p+'.tmp.png';bpy.ops.render.render(write_still=True);os.replace(p+'.tmp.png',p);print('FRAME',f,round(time.time()-t,1),flush=True)
