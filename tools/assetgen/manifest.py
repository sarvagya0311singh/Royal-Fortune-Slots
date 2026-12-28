import json, os, datetime, sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from kit import SHELL_DIR, GAME_DIR, HERE
from ui import KIT_SIZES, KIT_FILES   # step 47: the kit's sizes, written once, in the generator
from ui import SHELL_STATES           # step 54: the chrome buttons' states (kit 3)
import reel_cover                     # step 107: the cover behind a game's reels
SHELL=str(SHELL_DIR); GAME=str(GAME_DIR)
GEN = "generated 2026-08-28 by assetgen/kit.py — placeholder, replace with final art"
LIC = "placeholder-generated"

# STEP 38 — Synth Run's final art. The ten symbols, game.bg, game.frame and the
# lobby hero are the owner's supplied files, entering the pack through
# tools/assetgen/replace/ (only the @2x files; pack.py derives @1x and the blur
# variants). Every one of them — and each blur entry, derived from the same art
# by pack.py's motion_blur() — carries the owner's source and licence wording
# below (ART-BRIEF rule 5: no empty or wrong licence field). Before step 38 the
# symbols were Dragon Run's, drawn by tools/assetgen/art/ (deleted; git history
# keeps it).
ART_LIC = ("AI-generated for this personal, non-commercial project; used under OpenAI's "
           "Terms of Use")
ART_SRC = ("generated with ChatGPT image generation (OpenAI) from prompts written with "
           "Claude; final files supplied by the owner, 2026-11-24")

def A(id, path, w, h, anchor=(0.5,0.5), atlas=None, frame=None, note="",
      licence=LIC, source=GEN):
    d = dict(id=id, w=w, h=h, anchor=list(anchor), frames=1, licence=licence, source=source)
    if atlas: d.update(atlas=atlas, frame=frame)
    else: d.update(path=path)
    if note: d["note"] = note
    return d

SYM = [("PIC1","symbol.pic1"),("PIC2","symbol.pic2"),("PIC3","symbol.pic3"),("PIC4","symbol.pic4"),
       ("WILD","symbol.wild"),("A","symbol.a"),("K","symbol.k"),("Q","symbol.q"),
       ("10","symbol.10"),("9","symbol.9")]

game = dict(manifestVersion=1, scope="synth-run", basePath="assets/v1/",
  atlases={"symbols":{"json":"symbols.json","json@2x":"symbols@2x.json"},
           "symbols-blur":{"json":"symbols-blur.json","json@2x":"symbols-blur@2x.json"},
           # STEP 65: the paytable's thumbs, their own sheet (pack.py says why).
           "symbols-thumb":{"json":"symbols-thumb.json","json@2x":"symbols-thumb@2x.json"}},
  assets=[])
for fr, id in SYM:
    game["assets"].append(A(id, None, 180, 180, atlas="symbols", frame=fr,
        note="drawn on a 180x180 square; renderer centres it into the 178x180 cell",
        licence=ART_LIC, source=ART_SRC))
for fr, id in SYM:
    game["assets"].append(A(id.replace("symbol.","symbol.blur."), None, 180, 180,
        atlas="symbols-blur", frame=fr, note="pre-rendered vertical motion blur, used while reels spin",
        licence=ART_LIC, source=ART_SRC))
# STEP 65: the paytable's picture of each symbol — derived by pack.py from the same
# art, so the same licence and source. Anchored top-left: the paytable places it by
# its top-left corner in core/layout.ts, as the kit's pieces are placed.
for fr, id in SYM:
    game["assets"].append(A(id.replace("symbol.","symbol.thumb."), None, 120, 120, (0,0),
        atlas="symbols-thumb", frame=fr,
        note="the paytable's picture of a symbol; derived from the symbol by pack.py, never drawn by hand",
        licence=ART_LIC, source=ART_SRC))
game["assets"] += [
  A("game.bg","game-bg.webp",1180,800,(0,0),note="full logical canvas",
    licence=ART_LIC, source=ART_SRC),
  # STEP 69 (the owner's L5): the slot's full-screen splash, behind the bar on the
  # slot's cover. The owner's file arrived with the run's rulings (2026-12-10); its
  # licence and source are the Synth Run art's, as the owner said.
  A("game.splash","splash.webp",1180,800,(0,0),
    note="the slot's cover: full screen behind the loading bar; replace/game.splash.jpg (2360 x 1600)",
    licence=ART_LIC,
    source="generated with ChatGPT image generation (OpenAI); final file supplied by the owner, 2026-12-10"),
  A("game.frame","frame.webp",988,626,(0,0),
    note="sits at (96,96); 36px border; centre is transparent; the column dividers are painted in",
    licence=ART_LIC, source=ART_SRC),
  A("jackpot.strip","jackpot-strip.webp",936,44,(0,0),
    note="placeholder, UNUSED: no place on screen since step 38 (no room above the frame)"),
  A("lobby.hero.synth-run","hero.webp",380,560,(0,0),note="lobby key art for this game",
    licence=ART_LIC, source=ART_SRC),
]

SHELL_IDS = [
 ("topbar.bg","topbar-bg.webp",1180,66,(0,0),"file","top bar background at (0,0)"),
 ("bar.bg","bottombar-bg.webp",1180,78,(0,0),"file","bottom bar background at (0,722)"),
 ("lobby.bg","lobby-bg.webp",1180,800,(0,0),"file",""),
 ("topbar.home",None,44,44,(0.5,0.5),"atlas","live; disabled while in the lobby"),
 ("topbar.menu",None,44,44,(0.5,0.5),"atlas","opens SETTINGS (step 57)"),
 ("topbar.profile.ring",None,68,68,(0.5,0.5),"atlas","decorative ring around the avatar"),
 ("topbar.avatar.default",None,56,56,(0.5,0.5),"atlas","default avatar"),
 ("topbar.coin",None,34,34,(0.5,0.5),"atlas","sits inside the balance pill, left"),
 ("topbar.balancePill",None,250,52,(0.5,0.5),"atlas","FIXED SIZE - text shrinks to fit, box never grows"),
 ("topbar.store",None,200,52,(0.5,0.5),"atlas","inert in v1; STORE label is drawn as text"),
 ("topbar.store.icon",None,24,24,(0.5,0.5),"atlas",""),
 ("topbar.levelBadge",None,44,44,(0.5,0.5),"atlas","shows the level number as text"),
 ("topbar.levelTrack",None,200,14,(0,0.5),"atlas",""),
 ("topbar.levelFill",None,200,14,(0,0.5),"atlas","clipped horizontally by the code; never stretched"),
 ("bar.info",None,44,46,(0.5,0.5),"atlas","opens the PAYTABLE (step 58); disabled while a round runs"),
 ("bar.betMinus",None,44,46,(0.5,0.5),"atlas",""),
 ("bar.betPlus",None,44,46,(0.5,0.5),"atlas",""),
 ("bar.betValue",None,140,46,(0.5,0.5),"atlas","FIXED SIZE - text shrinks to fit"),
 ("bar.winBox",None,320,50,(0.5,0.5),"atlas","FIXED SIZE - one line of text only"),
 ("bar.turbo.off",None,64,50,(0.5,0.5),"atlas",""),
 ("bar.turbo.on",None,64,50,(0.5,0.5),"atlas",""),
 ("bar.spin.idle",None,180,56,(0.5,0.5),"atlas","no label: SPIN / STOP / AUTO are live text"),
 ("bar.spin.stop",None,180,56,(0.5,0.5),"atlas","no label: SPIN / STOP / AUTO are live text"),
 ("bar.spin.auto",None,180,56,(0.5,0.5),"atlas","no label: SPIN / STOP / AUTO are live text"),
 ("bar.spin.holdFill",None,180,56,(0.5,0.5),"atlas","white overlay revealed left-to-right during a 600ms hold"),
 ("overlay.winFrame",None,178,180,(0.5,0.5),"atlas","drawn over a winning cell; centre is transparent"),
 ("lobby.playButton",None,140,48,(0.5,0.5),"atlas","no label: PLAY is live text"),
 ("lobby.badge.popular",None,176,36,(0.5,0.5),"atlas","no label: MOST POPULAR is live text"),
 ("lobby.tile.placeholder",None,348,270,(0,0),"atlas","thumbnail for a game with no art yet; 348x270 makes the lobby band close with a single 20px gap (step 03)"),
]
LIC_FONT = "SIL Open Font License 1.1"
SRC_FONT = ("Poppins by Indian Type Foundry, via Google Fonts. woff2 subset to the "
            "game's character set; .fnt generated at 64px by tools/assetgen/fonts.py "
            "with tabular digits.")

shell = dict(manifestVersion=1, scope="shell", basePath="assets/v1/",
  atlases={"shell":{"json":"shell.json","json@2x":"shell@2x.json"},
           # STEP 47: the platform's popup and button kit, its own sheet (ui.py says why).
           "kit":{"json":"kit.json","json@2x":"kit@2x.json"},
           # STEP 51: kit 2's frames, a third sheet, so `kit` is not repacked.
           "kit2":{"json":"kit2.json","json@2x":"kit2@2x.json"},
           # STEP 54: kit 3's new pieces, a fourth sheet, so `kit` and `kit2` are not repacked.
           "kit3":{"json":"kit3.json","json@2x":"kit3@2x.json"}},
  fonts=[
    dict(id="font.bold",         path="fonts/poppins-bold.woff2",   format="woff2",
         family="Poppins", weight=700, use="DOM — lobby and the DOM top bar",
         licence=LIC_FONT, source=SRC_FONT),
    dict(id="font.medium",       path="fonts/poppins-medium.woff2", format="woff2",
         family="Poppins", weight=500, use="DOM — captions",
         licence=LIC_FONT, source=SRC_FONT),
    dict(id="bitmapfont.bold",   path="fonts/poppins-bold-64.fnt",  format="bmfont",
         family="Poppins", weight=700, size=64,
         use="Pixi — numbers, labels, every counter. Digits are tabular.",
         licence=LIC_FONT, source=SRC_FONT),
    dict(id="bitmapfont.medium", path="fonts/poppins-medium-64.fnt", format="bmfont",
         family="Poppins", weight=500, size=64, use="Pixi — captions",
         licence=LIC_FONT, source=SRC_FONT),
    # STEP 48: the display face — titles and button labels in the DOM.
    dict(id="font.display", path="fonts/rfs-display-bold.woff2", format="woff2",
         family="RFS Display", weight=700,
         use="DOM — the platform's titles and button labels (the profile panel and its popups)",
         licence=LIC_FONT,
         source=("Orbitron Bold 2.001 by The Orbitron Project Authors (Reserved Font Name "
                 "\"Orbitron\"), supplied by the owner 2026-12-01; subset to the game's "
                 "character set and renamed \"RFS Display\" by tools/assetgen/fonts.py, as OFL "
                 "clause 3 requires of a Modified Version. Licence: fonts/OFL-RFS-Display.txt.")),
  ],
  assets=[])
# STEP 54 — KIT 3, THE CHROME's FINAL ART: the owner's @2x files through replace/,
# drawn procedurally by tools/assetgen/chrome.py (its README: docs/art/kit3-README.md).
# Every one of the 29 ids above and its states carries this source and licence —
# except topbar.avatar.default, which is kit 1's profile.avatar.default downscaled by
# chrome.py, and so keeps kit 1's (KIT_LIC / KIT_SRC, below).
# STEP 48's kit source and licence (moved up at step 54: the shell loop below uses them).
KIT_LIC = ("AI-generated for this personal, non-commercial project; used under OpenAI's "
           "Terms of Use")
KIT_SRC = ("ChatGPT image generation (OpenAI) with the owner's approved mocks as style "
           "references; edges, states and lengths processed by the art chat's own Python; "
           "supplied by the owner 2026-12-01")
CHROME_LIC = "original work of this project"
CHROME_SRC = ("drawn procedurally by tools/assetgen/chrome.py (Pillow 12.2.0, NumPy 2.4.4), no image "
              "model, no third-party content; supplied by the owner 2026-12-03")
AVATAR_DEFAULT_NOTE = ("default avatar: kit 1's profile.avatar.default downscaled to 56 x 56 by "
                       "tools/assetgen/chrome.py (kit 3); licence and source are kit 1's")

def shell_source(id):
    if id == "topbar.avatar.default": return KIT_LIC, KIT_SRC
    return CHROME_LIC, CHROME_SRC

for id, path, w, h, anc, kind, note in SHELL_IDS:
    lic, src = shell_source(id)
    if id == "topbar.avatar.default": note = AVATAR_DEFAULT_NOTE
    shell["assets"].append(A(id, path, w, h, anc,
        atlas=("shell" if kind=="atlas" else None), frame=(id if kind=="atlas" else None), note=note,
        licence=lic, source=src))
    # STEP 54: the button's states (kit 3), each the base's size and anchor, in `shell`.
    for st in SHELL_STATES.get(id, ()):
        shell["assets"].append(A(id + st, None, w, h, anc, atlas="shell", frame=id + st,
            note=f"the {st[1:]} state of {id}; same size", licence=lic, source=src))

# STEP 47 — THE PLATFORM'S POPUP AND BUTTON KIT (the profile panel, the DELETE
# ACCOUNT popup, and every later popup). Shell art, generic ids, no game named.
# Anchored top-left: every one is placed by its top-left corner in core/layout.ts.
# A state id adds a suffix (.hover .pressed .disabled / .focus .error); the id
# without one is the normal state, and every state of one id shares its size.
# STEP 48 — the kit's FINAL ART: the owner's 36 @2x files, entering through
# replace/ (pack.py derives @1x). Its source record is docs/art/profile-kit-README.md.
# KIT_LIC and KIT_SRC: defined above the shell loop since step 54 (the default avatar uses them).
KIT_NOTES = {
    'profile.header': "the profile panel's title band; the title is live text",
    'modal.plate': "every popup's plate; the title band is its top 72 px; all text is live",
    'profile.avatar.ring': "its centre is TRANSPARENT: the avatar shows through",
    'ui.field': "FIXED SIZE - a label and a value, both live text that shrinks to fit",
    'ui.button.small.primary': "for later popups; unused at step 47",
}
# STEP 51 — KIT 2's source and licence (its README: docs/art/kit2-README.md), and
# the level-up burst's, which is NOT kit 2's file: the owner's 1760 x 1260 update,
# drawn procedurally (kit 2's own 1120 x 800 burst hid behind modal.plate).
KIT2_SRC = ("ChatGPT image generation (OpenAI), model '6 luna medium', 2 December 2026, with "
            "kit 1 as style references; processed by the art chat's own Python; supplied by the "
            "owner 2026-12-02")
BURST_SRC = ("drawn procedurally by the art chat's own Python (Pillow, NumPy), no image model, no "
             "third-party content; supplied by the owner 2026-12-02")
BURST_LIC = "original work of this project"
KIT_NOTES.update({
    'ui.levelup.burst': "behind the level-up popup's plate, above the dark cover; rays reach past the plate",
    'topbar.balance.glow': "centred on the 250 x 52 balance pill; its centre is transparent",
    'ui.avatar.choice': "the chooser's ring around a 64 x 64 thumb; its centre is transparent",
})

KIT_NOTES.update({   # step 54: kit 3's new pieces
    'ui.panel': "the large popup plate (the paytable); 10 px glow margin, 72 px title band; all text is live",
    'ui.panel.inset': "the paytable's content well; the pages are drawn 20 px inside it (step 66)",
    'ui.row': "one settings row's plate; its label and control are separate",
    'ui.tab': "a paytable tab; its label is live text",
    'ui.toggle.off': "a settings switch, off; a press flips it",
    'ui.toggle.on': "a settings switch, on; a press flips it",
    'ui.button.arrow.left': "the paytable pager, previous page",
    'ui.button.arrow.right': "the paytable pager, next page",
    # step 65: the LINES page's diagram
    'ui.payline.cell': "one cell of a payline diagram (5 x 3 per line), where the line does not run",
    'ui.payline.cell.on': "one cell of a payline diagram, where the line runs; same size and shape as ui.payline.cell",
    # step 67: the covers' progress bar
    'ui.loading.track': "the covers' progress bar, its empty track; the fill sits exactly on it",
    'ui.loading.fill': "the covers' progress bar, full; clipped from the left by the code to show the progress, never stretched",
})

# STEP 65: the payline cells are kit 3's style, licence and tool, but they were NOT
# in the kit the owner supplied on 2026-12-03: step 65 added them to chrome.py. So
# the same words, with the date and the hand that are true for them.
CHROME_SRC_65 = ("drawn procedurally by tools/assetgen/chrome.py (Pillow 12.2.0, NumPy 2.4.4), no image "
                 "model, no third-party content; added to chrome.py in kit 3's style by step 65, 2026-12-04")

# STEP 67: the loading bar, the same way (kit 3's style, licence and tool; drawn by step 67).
CHROME_SRC_67 = ("drawn procedurally by tools/assetgen/chrome.py (Pillow 12.2.0, NumPy 2.4.4), no image "
                 "model, no third-party content; added to chrome.py in kit 3's style by step 67, 2026-12-10")
def source_of(base, where):
    if base in ('ui.payline.cell', 'ui.payline.cell.on'): return CHROME_LIC, CHROME_SRC_65   # step 65
    if base in ('ui.loading.track', 'ui.loading.fill'): return CHROME_LIC, CHROME_SRC_67   # step 67
    if where == 'kit3' or base == 'ui.panel': return CHROME_LIC, CHROME_SRC   # step 54
    if base == 'ui.levelup.burst': return BURST_LIC, BURST_SRC
    if where == 'kit2' or base in KIT_FILES and base not in ('profile.header', 'profile.card.left', 'profile.card.right', 'modal.plate'):
        return KIT_LIC, KIT2_SRC
    return KIT_LIC, KIT_SRC

for base, (w, h, states, where) in KIT_SIZES.items():
    lic, src = source_of(base, where)
    for st in states:
        id = base + st
        note = KIT_NOTES.get(base, "") if st == "" else f"the {st[1:]} state of {base}; same size"
        if where != "file":
            shell["assets"].append(A(id, None, w, h, (0, 0), atlas=where, frame=id, note=note,
                                     licence=lic, source=src))
        else:
            shell["assets"].append(A(id, KIT_FILES[id], w, h, (0, 0), note=note,
                                     licence=lic, source=src))

# STEP 105: a game packed from replace/<game>/ by pack.py's `pack_game`: one record a game, its
# symbols in the order its paytable shows them, and where its art came from.
GAMES = {
    'viking-raid': dict(
        symbols=['helmet', 'axe', 'longship', 'raven', 'wild', 'scatter', 'a', 'k', 'q', '10', '9'],
        licence=ART_LIC,
        source=("generated with ChatGPT image generation (OpenAI) from prompts written with Claude "
                "(the art director); final files supplied by the owner, 2026-12-24")),
}
SHEETS = {'symbols': ('', 180, (0.5, 0.5), "drawn on a 180x180 square; renderer centres it into the 178x180 cell"),
          'symbols-blur': ('blur.', 180, (0.5, 0.5), "pre-rendered vertical motion blur, used while reels spin; derived by pack.py"),
          'symbols-thumb': ('thumb.', 120, (0, 0), "the paytable's picture of a symbol; derived by pack.py, never drawn by hand")}
LOOSE = {'game.bg': ('game-bg.webp', 1180, 800, "full logical canvas"),
         'game.splash': ('splash.webp', 1180, 800, "the slot's cover: full screen behind the loading bar"),
         'game.frame': ('frame.webp', 988, 626, "sits at (96,96); 36px border; centre is transparent; the column dividers are painted in"),
         'game.plate': ('plate.webp', 360, 28, "the plate above the reels (core/layout.ts game.plate); its text is live and shrinks to fit"),
         reel_cover.ID: (f'{reel_cover.FILE}.webp', *reel_cover.grid_area(), "behind the reels: above the background, below the frame (core/layout.ts game.gridArea); optional")}
for id, g in GAMES.items():
    pack = GAME_DIR.parents[2] / id / 'assets'
    own = dict(licence=g['licence'], source=g['source'])
    listed = []
    for sheet, (kind, size, anchor, note) in SHEETS.items():
        frames = json.load(open(pack / 'v1' / f'{sheet}.json'))['frames']
        if sorted(frames) != sorted(s.upper() for s in g['symbols']):   # never describe a sheet that says otherwise
            raise SystemExit(f'!! {id}: {sheet}.json holds {sorted(frames)}, not the symbols listed here')
        listed += [A(f'symbol.{kind}{s}', None, size, size, anchor, atlas=sheet, frame=s.upper(), note=note, **own)
                   for s in g['symbols']]
    # The cover is this project's own unless the game's folder supplies one (step 107).
    made = {} if (HERE / 'replace' / id / f'{reel_cover.ID}.png').exists() else {reel_cover.ID: dict(licence=reel_cover.LICENCE, source=reel_cover.SOURCE)}
    listed += [A(i, path, w, h, (0, 0), note=note, **made.get(i, own)) for i, (path, w, h, note) in LOOSE.items()
               if (pack / 'v1' / path).exists()]
    json.dump(dict(manifestVersion=1, scope=id, basePath='assets/v1/', atlases=game['atlases'], assets=listed),
              open(pack / 'manifest.json', 'w', newline='\n'), indent=2)
    print(id, 'assets:', len(listed))

json.dump(game,  open(f'{GAME}/../manifest.json','w', newline='\n'), indent=2)
json.dump(shell, open(f'{SHELL}/../manifest.json','w', newline='\n'), indent=2)
print("game assets:", len(game["assets"]), " shell assets:", len(shell["assets"]))
