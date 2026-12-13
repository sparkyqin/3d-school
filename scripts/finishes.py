"""Regenerate seamless surface maps using numpy, scipy and Pillow."""
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
rng=np.random.default_rng(1718)
N=512
y,x=np.indices((N,N))
def noise(w,h):
    a=gaussian_filter(rng.normal(size=x.shape),(h,w),mode='wrap')
    return a/a.std()
def write(name,rgb):
    Image.fromarray(np.uint8(np.clip(rgb,0,255))).save('src/assets/'+name+'.webp',quality=84,method=6)
def maps(name,albedo,height,rough):
    slope=lambda i:(np.roll(height,1,i)-np.roll(height,-1,i))*.5
    n=np.stack([slope(1),-slope(0),np.ones_like(x)],2)
    write(name,albedo)
    write(name+'-n',128+127*n/np.linalg.norm(n,axis=2,keepdims=True))
    write(name+'-r',np.repeat(rough[:,:,None],3,axis=2))
def joint(v,m):
    return np.minimum(v%m,m-v%m)
for wood in [False,True]:
    h,w=(64,256) if wood else (32,64)
    row=y//h
    u=x+(row%2)*w//2
    tone=rng.uniform(-1,1,(N//h,N//w))[row,(u//w)%(N//w)]
    seam=np.minimum(joint(y,h),joint(u,w))
    g=noise(.4,.4)
    if wood:
        grain=noise(15,.55)*6+noise(39,3)*8+np.sin(.9*y+noise(26,6)*2)*4
        plank=np.clip(seam/2,0,1)
        value=grain+tone*21+3*g-46*(1-plank)
        maps('oak',np.array([173,124,79])+value[:,:,None],.35*plank+grain*.009,.0*g+139+grain+tone*18)
    else:
        clay=noise(5,3)*6+noise(1.4,1.4)*6+g*6
        mask=np.clip((seam+g*.28-1)/1.65,0,1)
        color=np.array([145,85,62])+(tone*19+clay)[:,:,None]
        maps('brick',np.array([186,173,152])+(color-[186,173,152])*mask[:,:,None]+g[:,:,None]*3,mask*1.1+clay*.014,209+clay+tone*12)
