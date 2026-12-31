# Cuts figures out of the card art for the animation lab: each becomes a loose cutout plus the card it left behind.
# Run from the repo root: python3 lab/cut.py   (needs opencv-python-headless and numpy)
import cv2, numpy as np
SRC, OUT = 'assets/cards/vintage/', 'lab/art/'
# name: (card, rough outline of the figure, how bright the paper is, pieces to keep, stray lines thinner than this go)
FIGS = {
  'skeleton': ('spades-6', [[(160,105),(190,102),(238,125),(246,172),(262,192),(272,185),(276,112),(268,95),(286,38),(300,95),(294,130),(294,240),(268,300),(262,545),(150,552),(155,520),(165,430),(140,470),(138,350),(134,300),(134,240),(150,190),(166,172)]], 150, 2, 1),
  'ghost': ('spades-5', [[(180,88),(205,82),(232,100),(245,170),(285,185),(294,140),(342,128),(342,170),(318,200),(330,340),(285,322),(262,280),(262,330),(300,385),(326,425),(310,456),(282,462),(262,500),(280,528),(262,530),(240,512),(140,514),(134,456),(60,488),(52,470),(70,452),(108,444),(136,360),(158,225),(128,280),(104,345),(88,300),(104,200),(56,160),(60,130),(108,132),(122,185),(165,165)]], 158, 1, 3),
  'rat1': ('spades-2', [[(28,440),(28,210),(125,180),(205,205),(210,250),(175,310),(160,385),(110,392),(240,410),(242,442),(150,445),(60,415)]], 165, 1, 2),
  'rat2': ('spades-2', [[(155,140),(345,165),(375,290),(330,370),(260,412),(195,405),(196,365),(238,330),(228,295),(262,270),(238,235),(310,205),(300,190),(160,190)]], 165, 1, 2),
  'wolf': ('clubs-5', [[(155,115),(200,80),(222,90),(256,195),(300,370),(370,390),(355,455),(290,455),(255,460),(262,520),(180,505),(200,370),(150,340),(112,420),(75,385),(110,310),(125,290),(118,200),(170,160)]], 160, 1, 2),
  'sword7': ('diamonds-7', [[(199,88),(222,130),(222,360),(258,360),(258,400),(222,405),(222,470),(210,505),(188,505),(178,470),(180,405),(142,400),(142,360),(180,360),(180,130)]], 170, 1, 3),
  'sword10': ('diamonds-10', [[(330,38),(372,45),(372,85),(310,180),(338,235),(320,250),(290,215),(255,300),(60,540),(32,555),(36,520),(215,220),(195,150),(255,150),(280,130)]], 150, 1, 5),
}
def cut(card, polys, bright, keep, k):
    im = cv2.imread(SRC + card + '.webp')
    h, w = im.shape[:2]
    lim = np.zeros((h, w), np.uint8)
    for p in polys: cv2.fillPoly(lim, [np.array(p)], 255)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    paper = ((cv2.GaussianBlur(g, (3, 3), 0) > bright) | (lim == 0)).astype(np.uint8)
    b, gr, r = [cv2.GaussianBlur(c, (5, 5), 0).astype(int) for c in cv2.split(im)]
    if card == 'spades-5': paper = ((paper > 0) & ((gr - r < -7) | (lim == 0))).astype(np.uint8)  # the ghost is pale but green
    if card.startswith('diamonds'):  # red pips behind a blade count as paper, but the greatsword's grip is red too
        red = (r - gr > 45)
        if card == 'diamonds-10': grip = np.zeros((h, w), np.uint8); cv2.fillPoly(grip, [np.array([(278,165),(334,72),(352,82),(296,178)])], 1); red &= grip == 0
        paper = ((paper > 0) | red).astype(np.uint8)
    # paper that the outside can reach without crossing ink is background
    n, lab = cv2.connectedComponents(paper, connectivity=4)
    m = ((lab != lab[2, 2]) & (lim > 0)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((k, k), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    best = 1 + np.argsort(-st[1:, 4])[:keep]
    m = np.isin(lab, best).astype(np.uint8) * 255
    return im, m
blank = {}
for name, (card, *a) in FIGS.items():
    im, m = cut(card, *a)
    soft = cv2.GaussianBlur(m, (3, 3), 0)
    ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() - 3, xs.max() + 4, ys.min() - 3, ys.max() + 4
    x0, y0 = max(0, x0), max(0, y0)
    cv2.imwrite(OUT + name + '.webp', np.dstack([im, soft])[y0:y1, x0:x1], [cv2.IMWRITE_WEBP_QUALITY, 90])
    print(f"{name}: x {x0}, y {y0}, w {min(400,x1) - x0}, h {min(600,y1) - y0}")
    b = blank.setdefault(card, [im.copy(), np.zeros(m.shape, np.uint8)]); b[1] |= m
rng = np.random.default_rng(1)
for card, (im, m) in blank.items():  # the card it left: bare paper with a faint print where the figure stood
    hole = cv2.dilate(m, np.ones((15, 15), np.uint8))
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); red = im[..., 2].astype(int) - im[..., 1]
    ok = cv2.erode(((g > 165) & (red < 45) & (hole == 0)).astype(np.uint8), np.ones((5, 5))).astype(np.float32)  # clean paper only
    p = cv2.GaussianBlur(im.astype(np.float32) * ok[..., None], (0, 0), 38) / (cv2.GaussianBlur(ok, (0, 0), 38)[..., None] + 1e-4)
    p += cv2.GaussianBlur(rng.normal(0, 14, im.shape[:2]), (0, 0), 1)[..., None]
    k = cv2.GaussianBlur(hole, (0, 0), 1.5)[..., None] / 255.
    p *= 1 - .13 * cv2.GaussianBlur(m, (0, 0), 2)[..., None] / 255.
    cv2.imwrite(OUT + card + '-left.webp', np.clip(im * (1 - k) + p * k, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
# The potion with its bottle empty: the red liquid becomes plain glass. The lab shows the full one above it and lowers the level.
im = cv2.imread(SRC + 'hearts-5.webp'); lim = np.zeros(im.shape[:2], np.uint8)
cv2.fillPoly(lim, [np.array([(108,332),(286,332),(294,378),(278,415),(240,442),(155,442),(118,415),(100,378)])], 255)
r, g = im[..., 2].astype(np.float32), im[..., 1].astype(np.float32)
k = cv2.GaussianBlur(((lim > 0) & (r - g > 25)).astype(np.float32), (3, 3), 0)[..., None]
lum = np.clip((r * .8 + g * .2) * .95 + 8, 0, 225)[..., None]
cv2.imwrite(OUT + 'potion-empty.webp', np.clip(im * (1 - k) + lum * np.array([.90, .96, .90]) * k, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
