import numpy as np
from PIL import Image
def mk(W,H,out):
    y,x=np.mgrid[0:H,0:W].astype(float);x/=W;y/=H
    base=np.array([12,14,12.]);im=np.ones((H,W,3))*base
    px=(x*W)/ (W/430 if W<1200 else W/1320); py=(y*H)/(H/884 if W<1200 else H/760)
    def g(cx,cy,r,c,a):
        global_=np.exp(-(((px-cx)/r)**2+((py-cy)/r)**2)*2.2)*a
        return global_[...,None],np.array(c,float)
    L=[(78,238,250,(40,150,80),.62),(326,663,250,(190,180,40),.58),(215,442,430,(28,100,55),.2)] if W<1200 else [(200,200,420,(40,150,80),.6),(1080,560,420,(190,180,40),.55)]
    for a in L:
        k,c=g(*a);im=im*(1-k)+c*k
    im+=np.random.default_rng(1).normal(0,1.1,(H,W,1))
    Image.fromarray(im.clip(0,255).astype('uint8')).save(out,quality=95)
mk(860,1768,'bg.png');mk(2640,1520,'bgd.png')
