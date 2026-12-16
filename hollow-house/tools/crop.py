import sys
from PIL import Image
im=Image.open(sys.argv[1]); x,y,w,h=map(int,sys.argv[3:7]); k=int(sys.argv[7]) if len(sys.argv)>7 else 2
c=im.crop((x,y,x+w,y+h)); c=c.resize((w*k,h*k),Image.NEAREST); c.save(sys.argv[2])
