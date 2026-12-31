import sys, math, os; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import os as _os; _os.chdir(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','..'))
from PIL import Image, ImageDraw
from arutil import ar, font
import imageio_ffmpeg

W,H,FPS=1080,1920,24
BOLD='play-store/fonts/Alexandria-Bold.ttf'
SEMI='play-store/fonts/Alexandria-SemiBold.ttf'
MED='play-store/fonts/Alexandria-Medium.ttf'
CREAM=(255,250,244); WINE=(139,48,52)
SRC={n:Image.open(f'public/social/reel/{n}').convert('RGB') for n in ['scene-01.jpg','scene-02.jpg','scene-03.jpg']}

def cover(im,zoom):
    w,h=im.size
    scale=max(W/w,H/h)*zoom
    nw,nh=int(w*scale),int(h*scale)
    im=im.resize((nw,nh),Image.LANCZOS)
    left=(nw-W)//2; top=(nh-H)//2
    return im.crop((left,top,left+W,top+H))

def scrim():
    g=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(g)
    start=880
    for y in range(start,H):
        i=y-start
        a=int(215*(i/(H-start))**1.15)
        d.line([(0,y),(W,y)],fill=(10,7,6,a))
    return g
SCRIM=scrim()

def overlay(lines,big=90,small=None,extra_brand=False):
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    y=1120
    for ln in lines:
        f=font(BOLD,big); t=ar(ln,BOLD); box=d.textbbox((0,0),t,font=f)
        x=(W-(box[2]-box[0]))//2-box[0]
        d.text((x+3,y+6),t,font=f,fill=(0,0,0,110))
        d.text((x,y),t,font=f,fill=CREAM,stroke_width=3,stroke_fill=(28,14,12,150))
        y+=big+30
    if small:
        f=font(MED,44); t=ar(small,MED); box=d.textbbox((0,0),t,font=f)
        sx=(W-(box[2]-box[0]))//2-box[0]
        d.text((sx+2,y+16),t,font=f,fill=(0,0,0,110))
        d.text((sx,y+12),t,font=f,fill=(255,250,244,235),stroke_width=2,stroke_fill=(28,14,12,140))
    return ov

def brand_card():
    im=Image.new('RGB',(W,H),WINE); d=ImageDraw.Draw(im)
    top=(139,48,52); bot=(80,26,29)
    for yy in range(H):
        r=yy/H
        d.line([(0,yy),(W,yy)],fill=(int(top[0]+(bot[0]-top[0])*r),int(top[1]+(bot[1]-top[1])*r),int(top[2]+(bot[2]-top[2])*r)))
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
    od.ellipse([560,-260,1500,680],fill=(255,255,255,16))
    od.ellipse([-260,1180,560,2000],fill=(56,91,77,120))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB')
    d=ImageDraw.Draw(im)
    tile=190; x=(W-tile)//2; y=560
    d.rounded_rectangle([x,y,x+tile,y+tile],radius=44,fill=CREAM)
    cx=x+tile//2; base=y+144
    d.arc([cx-42,base-104,cx+42,base-20],start=180,end=360,fill=WINE,width=14)
    d.line([cx-42,base-62,cx-42,base],fill=WINE,width=14)
    d.line([cx+42,base-62,cx+42,base],fill=WINE,width=14)
    d.line([cx,base-82,cx,base-6],fill=WINE,width=11)
    d.ellipse([cx-8,y+30,cx+8,y+46],fill=WINE)
    f=font(BOLD,132); t=ar('يلا نخرج',BOLD); box=d.textbbox((0,0),t,font=f)
    d.text(((W-(box[2]-box[0]))//2-box[0],815),t,font=f,fill=CREAM)
    lat_y=box[3]+815+34
    f=font(SEMI,32); t='Y A L L A   N A K H R O G'; box=d.textbbox((0,0),t,font=f)
    d.text(((W-(box[2]-box[0]))//2,lat_y),t,font=f,fill=(255,250,244,220))
    f=font(BOLD,60); t=ar('اللينك في البايو',BOLD); box=d.textbbox((0,0),t,font=f)
    d.text(((W-(box[2]-box[0]))//2-box[0],lat_y+130),t,font=f,fill=CREAM)
    f=font(MED,38); t=ar('دليل خروجات شبين الكوم',MED); box=d.textbbox((0,0),t,font=f)
    d.text(((W-(box[2]-box[0]))//2-box[0],lat_y+240),t,font=f,fill=(255,250,244,215))
    return im

BRAND=brand_card()
SEGS=[
 (0.0,3.4,'scene-01.jpg',['محتار تخرج','فين في شبين؟'],None),
 (3.4,6.2,'scene-02.jpg',['مطاعم · كافيهات','ترفيه'],None),
 (6.2,10.0,'scene-03.jpg',['كل الأماكن','في مكان واحد'],None),
 (10.0,13.8,'scene-01.jpg',['بالصور والمواعيد','والمنيو'],None),
 (13.8,16.9,'scene-02.jpg',['كلّم المكان','أو روحله'],'على طول من الموقع'),
]
END=20.0; XF=0.40; BRAND_START=16.9

prepped=[]
for s,e,src,lines,small in SEGS:
    prepped.append({'s':s,'e':e,'src':SRC[src],'ov':overlay(lines,small=small)})

def scene_frame(seg,t):
    local=(t-seg['s'])/(seg['e']-seg['s'])
    zoom=1.0+0.09*max(0.0,min(1.0,local))
    base=cover(seg['src'],zoom)
    out=Image.alpha_composite(base.convert('RGBA'),SCRIM)
    out=Image.alpha_composite(out,seg['ov'])
    return out

def frame_at(t):
    if t>=BRAND_START:
        a=min(1.0,(t-BRAND_START)/XF)
        if a>=1.0: return BRAND.copy()
        base=Image.alpha_composite(cover(SRC['scene-02.jpg'],1.09).convert('RGBA'),SCRIM)
        base=Image.alpha_composite(base,prepped[-1]['ov']).convert('RGB')
        return Image.blend(base,BRAND,a)
    cur=None
    for seg in prepped:
        if seg['s']<=t<seg['e']: cur=seg; break
    if cur is None: cur=prepped[-1]
    img=scene_frame(cur,t)
    # crossfade from previous
    idx=prepped.index(cur)
    if idx>0 and t-cur['s']<XF:
        prev=prepped[idx-1]
        a=(t-cur['s'])/XF
        return Image.blend(scene_frame(prev,t),img,a).convert('RGB')
    return img.convert('RGB')

total=int(END*FPS)
out='public/social/reel/reel-01-yalla-nakhrog.mp4'
ff=imageio_ffmpeg.get_ffmpeg_exe()
import subprocess
cmd=[ff,'-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
     '-c:v','libx264','-pix_fmt','yuv420p','-crf','23','-preset','medium','-movflags','+faststart',out]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
for i in range(total):
    fr=frame_at(i/FPS)
    p.stdin.write(fr.tobytes())
p.stdin.close(); err=p.stderr.read().decode()[-400:]
p.wait()
print('exit',p.returncode,'size',round(os.path.getsize(out)/1024/1024,1),'MB')
if p.returncode: print(err)
