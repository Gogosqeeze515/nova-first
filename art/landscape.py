"""Generate the original night landscape for the Reepd introduction."""
from PIL import Image,ImageDraw
import numpy as np
rng=np.random.default_rng(454)
w,h=2560,1600
y,x=np.ogrid[:h,:w]
y=y/h
x=x/w
def noise(a,b):
 return np.asarray(Image.fromarray(rng.standard_normal((b,a)).astype('f')).resize((w,h),Image.Resampling.BICUBIC))
def rgb(c):
 return np.array(c,dtype='f')
cloud=sum(noise(8*2**i,5*2**i)*.63**i for i in range(8))
light=np.exp(-((x-.5)/.53)**2-((y-.85)/.29)**2)
sky=rgb([7,7,13])+light[:,:,None]**1.4*rgb([102,83,182])
sky+=rgb([155,105,70])*np.exp(-((x-.5)/.4)**2-((y-.86)/.1)**2)[:,:,None]
sky+=rgb([12,9,18])*(cloud*light**.72)[:,:,None]
sky+=rgb([30,24,60])*(np.exp(-((y+.34*x-.84+cloud*.027)/.105)**2)*light)[:,:,None]
for i in range(3000):
 a,b=rng.integers(10,w-10),rng.integers(10,h-10)
 intensity=rng.power(.55)*(.32 if abs(a/w-.5)<.24 and b/h<.57 else .87)
 radius=rng.uniform(.28,1.08)
 yy,xx=np.ogrid[-8:9,-8:9]
 r=xx**2+yy**2
 spark=np.exp(-r/(radius**2))+.09*np.exp(-r/13)
 if i%70==0: spark+=.4*np.exp(-xx**2-yy**2/14)+.4*np.exp(-yy**2-xx**2/14)
 sky[b-8:b+9,a-8:a+9]+=rgb([206,201,248])*(spark*intensity)[:,:,None]
def ridge(points,i,col,fog):
 global sky
 line=np.interp(x,np.linspace(0,1,len(points)),points)
 for k in range(9):
  count=12*2**k
  line+=np.interp(x,np.linspace(0,1,count),rng.standard_normal(count))*.016*.57**k
 d=y-line
 slope=np.gradient(line[0])*w
 shade=np.clip(.6+(slope*np.sign(x-.5))*.16,0,1.4)
 # Erode vertical faces with slanted, branching ridgelines.
 columns=np.arange(w)
 offset=(d*(np.sign(x-.5)*.35+cloud*.2)*w).astype(int)
 strata=shade.ravel()[np.clip(columns-offset,0,w-1)]
 rock=(.34*strata*np.exp(-np.maximum(d,0)*45)+.14*cloud)
 layer=rgb(col)+rgb(fog)*(rock*light)[:,:,None]
 layer+=rgb(fog)*np.clip(d*7,0,1)[:,:,None]*light[:,:,None]
 sky=np.where((d>=0)[:,:,None],layer,sky)
ridge([.66,.72,.695,.76,.75,.80,.79,.825,.78,.77,.71,.69,.64],0,[46,40,82],[70,55,88])
ridge([.69,.68,.71,.79,.80,.838,.85,.83,.79,.80,.73,.68,.69],1,[28,25,53],[46,35,65])
ridge([.735,.76,.80,.81,.86,.874,.89,.84,.82,.815,.75,.74,.72],2,[15,14,31],[26,19,43])
ridge([.77,.79,.83,.88,.875,.91,.92,.91,.88,.86,.81,.785,.76],3,[10,9,19],[13,10,26])
ridge([.82,.85,.89,.89,.935,.94,.965,.94,.918,.89,.87,.81,.79],4,[7,7,13],[3,2,6])
sky+=rng.standard_normal((h,w,1))*1.65
Image.fromarray(np.clip(sky,0,255).astype('uint8')).save('night.webp',quality=93)
