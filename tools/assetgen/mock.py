import sys, json, os
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from PIL import Image, ImageDraw
from kit import *
SHELL=str(SHELL_DIR); GAME=str(GAME_DIR)

def load_atlas(d, name):
    meta=json.load(open(os.path.join(d,f'{name}.json')))
    sheet=Image.open(os.path.join(d,f'{name}.webp')).convert("RGBA")
    out={}
    for k,v in meta['frames'].items():
        f=v['frame']; out[k]=sheet.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
    return out
S=load_atlas(SHELL,'shell'); SYM=load_atlas(GAME,'symbols')
def img(p): return Image.open(p).convert("RGBA")

def blit(c, im, cx, cy):   c.alpha_composite(im, (int(cx-im.size[0]/2), int(cy-im.size[1]/2)))
def blitp(c, im, x, y):    c.alpha_composite(im, (int(x), int(y)))

def topbar(c, home_on):
    blitp(c, img(f'{SHELL}/topbar-bg.webp'), 0, 0)
    h=S['topbar.home'].copy()
    if not home_on:
        a=h.split()[3].point(lambda v:int(v*0.40)); h.putalpha(a)
    blit(c,h,40,33)
    blit(c,S['topbar.profile.ring'],104,33); blit(c,S['topbar.avatar.default'],104,33)
    blit(c,S['topbar.balancePill'],265,33); blit(c,S['topbar.coin'],160,33)
    d=ImageDraw.Draw(c)
    d.text((300,32),"5,198,500",font=f(FONT_UI,20),fill=(255,236,186),anchor="mm")
    blit(c,S['topbar.store'],590,33); blit(c,S['topbar.store.icon'],548,33)
    d.text((605,32),"STORE",font=f(FONT_UI,19),fill=(70,36,2),anchor="mm")
    blit(c,S['topbar.levelBadge'],760,33)
    d.text((760,32),"4",font=f(FONT_UI,20),fill=(6,40,66),anchor="mm")
    blitp(c,S['topbar.levelTrack'],790,26)
    fill=S['topbar.levelFill'].crop((0,0,132,14)); blitp(c,fill,790,26)
    d.text((790,50),"66% TO LEVEL 5",font=f(FONT_UIM,10),fill=(196,180,224),anchor="lm")
    blit(c,S['topbar.menu'],1140,33)

STRIPS=json.load(open(MATH_DIR / 'reelStrips.json'))['base']
# Column centres for the CENTRED frame (x 122). Superseded [194,378,562,746,930],
# which came from design brief §3 before ERRATA-design-brief.md overruled its
# frame x. These must equal core/layout.ts's `game.columnCentres` — that file's
# GRID_CLOSES derives them and refuses to load if they drift. Rows unchanged:
# the centring is horizontal only.
COLX=[222,406,590,774,958]; ROWY=[235,421,607]

def game_screen(offsets=(5,4,7,6,2), win_cells=((0,1),(1,1),(2,1))):
    c=Image.new("RGBA",(1180,800),(0,0,0,255))
    blitp(c,img(f'{GAME}/game-bg.webp'),0,0)
    blitp(c,img(f'{GAME}/frame.webp'),122,134)   # was 94; centred — 122/122, see the errata
    for r in range(5):
        st=STRIPS[r]; n=len(st); o=offsets[r]
        for row in range(3):
            blit(c,SYM[st[(o+row)%n]],COLX[r],ROWY[row])
    for (rr,row) in win_cells: blit(c,S['overlay.winFrame'],COLX[rr],ROWY[row])
    topbar(c,True)
    blitp(c,img(f'{SHELL}/bottombar-bg.webp'),0,722)
    d=ImageDraw.Draw(c); cy=761
    blit(c,S['bar.info'],40,cy)
    blit(c,S['bar.betMinus'],94,cy); blit(c,S['bar.betValue'],186,cy); blit(c,S['bar.betPlus'],278,cy)
    d.text((186,cy-6),"20,000",font=f(FONT_UI,17),fill=(255,236,186),anchor="mm")
    d.text((186,cy+13),"TOTAL BET",font=f(FONT_UIM,9),fill=(178,160,212),anchor="mm")
    blit(c,S['bar.winBox'],590,cy)
    d.text((590,cy-7),"WIN",font=f(FONT_UIM,10),fill=(255,197,66),anchor="mm")
    d.text((590,cy+9),"160,000",font=f(FONT_UI,20),fill=(255,244,214),anchor="mm")
    blit(c,S['bar.turbo.off'],860,cy); blit(c,S['bar.spin.idle'],1030,cy)
    return c

def lobby():
    c=Image.new("RGBA",(1180,800),(0,0,0,255))
    blitp(c,img(f'{SHELL}/lobby-bg.webp'),0,0)
    topbar(c,False)
    blitp(c,S['lobby.badge.popular'],32,80)
    blitp(c,img(f'{GAME}/hero.webp'),32,126)
    blit(c,S['lobby.playButton'],330,648)
    d=ImageDraw.Draw(c)
    for i in range(2):
        for j in range(2):
            x=440+j*310; y=126+i*220
            d.rounded_rectangle([x,y,x+290,y+195],18,outline=(255,255,255,46),width=2)
            d.text((x+145,y+98),"RESERVED ROW",font=f(FONT_UIM,12),fill=(255,255,255,60),anchor="mm")
    d.rectangle([0,714,1180,800],fill=(10,5,24,235))
    d.text((590,757),"LOBBY BOTTOM BAR — RESERVED, EMPTY IN V1",font=f(FONT_UIM,11),
           fill=(150,136,180),anchor="mm")
    return c

DOCS_REF.mkdir(parents=True, exist_ok=True)
g=game_screen(); g.convert("RGB").save(DOCS_REF / 'mock-game.png')
l=lobby();       l.convert("RGB").save(DOCS_REF / 'mock-lobby.png')
print("wrote", DOCS_REF / 'mock-game.png', "and mock-lobby.png")
