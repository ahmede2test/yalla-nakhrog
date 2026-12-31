import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import os as _os; _os.chdir(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','..'))
from PIL import Image, ImageDraw
from arutil import ar, font
W,H=1080,1350
BOLD='play-store/fonts/Alexandria-Bold.ttf'
SEMI='play-store/fonts/Alexandria-SemiBold.ttf'
MED='play-store/fonts/Alexandria-Medium.ttf'
CREAM=(255,250,244)
WINE=(139,48,52)

img=Image.new('RGB',(W,H),WINE); d=ImageDraw.Draw(img)
top=(139,48,52); bot=(88,29,32)
for y in range(H):
    r=y/H
    d.line([(0,y),(W,y)],fill=(int(top[0]+(bot[0]-top[0])*r),int(top[1]+(bot[1]-top[1])*r),int(top[2]+(bot[2]-top[2])*r)))
ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
od.ellipse([520,-200,1400,680],fill=(255,255,255,14))
od.ellipse([-200,900,520,1620],fill=(56,91,77,110))
img=Image.alpha_composite(img.convert('RGBA'),ov).convert('RGB')
d=ImageDraw.Draw(img)

def center(text,y,f,fill):
    t=ar(text,f.path if hasattr(f,'path') else BOLD)
    box=d.textbbox((0,0),t,font=f)
    d.text(((W-(box[2]-box[0]))/2-box[0],y),t,font=f,fill=fill)

# logo tile
tile=136; x=(W-tile)//2; y=96
d.rounded_rectangle([x,y,x+tile,y+tile],radius=32,fill=CREAM)
cx=x+tile//2; base=y+104
d.arc([cx-30,base-74,cx+30,base-14],start=180,end=360,fill=WINE,width=10)
d.line([cx-30,base-44,cx-30,base],fill=WINE,width=10)
d.line([cx+30,base-44,cx+30,base],fill=WINE,width=10)
d.line([cx,base-58,cx,base-4],fill=WINE,width=8)
d.ellipse([cx-6,y+22,cx+6,y+34],fill=WINE)

center('يلا نخرج',286,font(BOLD,94),CREAM)
t='Y A L L A   N A K H R O G'; f=font(SEMI,26)
box=d.textbbox((0,0),t,font=f); d.text(((W-(box[2]-box[0]))/2,428),t,font=f,fill=(255,250,244,225))
center('دليل خروجات',520,font(BOLD,64),CREAM)
center('شبين الكوم',614,font(BOLD,64),CREAM)
center('مطاعم · كافيهات · ترفيه',762,font(MED,34),(255,250,244,240))
center('بالصور والمواعيد والمنيو',818,font(MED,34),(255,250,244,240))

pw,ph=620,108; px=(W-pw)//2; py=930
d.rounded_rectangle([px,py,px+pw,py+ph],radius=54,fill=CREAM)
f=font(BOLD,38); t=ar('كل مكان بعد مراجعة بشرية',BOLD); box=d.textbbox((0,0),t,font=f)
d.text(((W-(box[2]-box[0]))/2-box[0],py+32),t,font=f,fill=WINE)

center('الإدراج مجاني لأصحاب الأماكن',1172,font(SEMI,32),CREAM)
f=font(MED,28); t='yalla-nakhrog.vercel.app'; box=d.textbbox((0,0),t,font=f)
d.text(((W-(box[2]-box[0]))/2,1242),t,font=f,fill=(255,250,244,205))

img.save('public/social/post-01-launch.png','PNG')
print('saved')
