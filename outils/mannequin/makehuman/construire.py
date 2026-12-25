"""Construit le mannequin de l'appli à partir du corps MakeHuman (CC0).
Sorties : corps.bin (maillage compact) et corps.json (squelette au repos).
Repère : x devant, y haut, z droite, en mètres, origine au centre du bassin."""
import json, os, sys, numpy as np
from corps0 import charger
SORTIE = sys.argv[1] if len(sys.argv) > 1 else '.'
V, F = charger()
sk = json.load(open('default.mhskel')); B = sk['bones']
N = 13380
toP = lambda A: np.stack([A[..., 2], A[..., 1], -A[..., 0]], -1) / 10
W3 = toP(V)
def J(b, bout='head'): return W3[sk['joints'][B[b][bout]]].mean(0)
hD, hG = J('upperleg01.R'), J('upperleg01.L')
ORIG = (hD + hG) / 2 + np.array([0, .04, 0])
W3 = W3 - ORIG
ORIG0 = ORIG; ORIG = np.zeros(3)   # J() est désormais dans le repère du bassin
P = W3[:N].copy()
P[:, 2] = P[:, 2]
tri = np.array([[f[0], f[1], f[2]] for f in F] + [[f[0], f[2], f[3]] for f in F])

# --- os de l'appli <- os MakeHuman
COTES = [('D', '.R'), ('G', '.L')]
noms = ['bassin', 'col1', 'col2', 'col3', 'thorax', 'cou', 'tete']
carte = {'root': 'bassin', 'pelvis.L': 'bassin', 'pelvis.R': 'bassin', 'spine05': 'bassin', 'spine04': 'col1', 'spine03': 'col2', 'spine02': 'col3',
         'spine01': 'thorax', 'breast.L': 'thorax', 'breast.R': 'thorax', 'neck01': 'cou', 'neck02': 'cou', 'neck03': 'cou'}
for c, m in COTES:
    for a, l in [('clavicule', ['clavicle', 'shoulder01']), ('bras1', ['upperarm01']), ('bras2', ['upperarm02']), ('avbras1', ['lowerarm01']), ('avbras2', ['lowerarm02']),
                 ('main', ['wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4']),
                 *[(f'doigt{d}{k}', [f'finger{d}-{k}']) for d in range(1, 6) for k in range(1, 4)],
                 ('cuisse1', ['upperleg01']), ('cuisse2', ['upperleg02']), ('jambe1', ['lowerleg01']), ('jambe2', ['lowerleg02']), ('pied', ['foot'])]:
        noms.append(a + c)
        for x in l: carte[x + m] = a + c
    noms.append('orteils' + c)
    for b in B:
        if b.startswith('toe') and b.endswith(m): carte[b] = 'orteils' + c
for b in B: carte.setdefault(b, 'tete')
iN = {n: i for i, n in enumerate(noms)}
Wm = np.zeros((N, len(noms)))
for b, l in json.load(open('default_weights.mhw'))['weights'].items():
    for i, w in l:
        if i < N: Wm[i, iN[carte[b]]] += w
Wm /= np.maximum(Wm.sum(1, keepdims=True), 1e-9)
poids = lambda *n: sum(Wm[:, iN[x]] for x in n)

# --- lissages (sur les arêtes du maillage)
import collections
vois = [set() for _ in range(N)]
for f in F:
    for a, b in zip(f, f[1:] + f[:1]): vois[a].add(b); vois[b].add(a)
from scipy.sparse import csr_matrix
r = [i for i in range(N) for _ in vois[i]]; c_ = [j for i in range(N) for j in vois[i]]
L = csr_matrix((np.ones(len(r)), (r, c_)), shape=(N, N)); L = csr_matrix(L.multiply(1 / np.maximum(np.asarray(L.sum(1)), 1)))
def lisser(X, m, n, pas=.6):
    m = (m * pas)[:, None] if X.ndim > 1 else m * pas
    for _ in range(n): X = X + m * (L @ X - X)
    return X
def normales(P):
    n = np.zeros_like(P); t = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], t)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
y, z, az = P[:, 1], P[:, 2], np.abs(P[:, 2])

# tête
tete = poids('tete')
centreTete = J('head') - ORIG + np.array([.0, .06, 0])
# buste : petits détails (nombril, mamelons) estompés
P = lisser(P, ss(.02, .1, y) * (1 - tete) * (poids('bassin', 'col1', 'col2', 'col3', 'thorax')) * .6, 6)
# short
short = ss(-.155, -.165 + .02, y) * ss(.185, .155, y) * np.clip(poids('bassin', 'col1', 'cuisse1D', 'cuisse2D', 'cuisse1G', 'cuisse2G'), 0, 1)
P = lisser(P, short * ss(.11, .02, az), 25)
P = lisser(P, short, 4)
# chaussures : orteils fondus
sol = P[:, 1].min()
piedw = poids('piedD', 'piedG', 'orteilsD', 'orteilsG')
ch = np.clip(piedw * 1.3, 0, 1) * ss(sol + .115, sol + .09, P[:, 1])
ort = np.clip(poids('orteilsD', 'orteilsG') * 1.6, 0, 1)
Pp = P.copy(); P = lisser(P, ort, 160); P = lisser(P, ch * .3, 20)
# le lissage raccourcit le bout du pied : on le remet à sa longueur
for sgn in (1, -1):
    m_ = (ort > .5) & (P[:, 2] * sgn > 0); k_ = (Pp[m_, 0].max() - Pp[m_, 0].min()) / max(1e-6, P[m_, 0].max() - P[m_, 0].min()); x0 = P[m_, 0].min()
    v_ = (P[:, 2] * sgn > 0) & (P[:, 0] > x0) & (ort > 0); P[v_, 0] = x0 + (P[v_, 0] - x0) * (1 + (k_ * .97 - 1) * ort[v_])
n = normales(P); P = P + n * (.007 * ch + .0045 * short)[:, None]
P[:, 1] = np.where(ch > .3, np.maximum(P[:, 1], sol), P[:, 1])

# --- muscles
n = normales(lisser(P, np.ones(N), 3)); y, z, az = P[:, 1], P[:, 2], np.abs(P[:, 2]); nx = n[:, 0]
E = .03
bande = lambda d: np.clip(.5 + d / E, 0, 1)          # d > 0 à l'intérieur (mètres)
ang = lambda d: np.clip(.5 + d / 40, 0, 1)            # d en degrés
et = lambda *m: np.minimum.reduce(m); ou = lambda *m: np.maximum.reduce(m)
def ell(dz, dy, rz, ry, p=2.4):
    q = (np.abs(dz / rz) ** p + np.abs(dy / ry) ** p) ** (1 / p); return (1 - q) * min(rz, ry)
devant, dos = np.clip(.5 + nx * 2.2, 0, 1), np.clip(.5 - nx * 2.2, 0, 1)
bras = poids(*[x + c for c in 'DG' for x in ('bras1', 'bras2', 'avbras1', 'avbras2', 'main', *[f'doigt{q}{k}' for q in range(1, 6) for k in range(1, 4)])])
bas = poids(*[x + c for c in 'DG' for x in ('bras2', 'avbras1', 'avbras2', 'main')])
tronc = np.clip((.55 - bras) / .3, 0, 1)
cu = poids('cuisse2D', 'cuisse2G')
yo = lambda px: .03 + (500 - px) * .00195 - ORIG0[1]      # repère de la vue brute -> repère bassin
M = {}
M['pectoraux'] = et(np.clip((.9 - bras) / .3, 0, 1), bande(ell(az - .088, y - yo(256) , .088, .082 , 2.6)), devant, bande(az - .004), np.clip((.8 - bas) / .3, 0, 1))
M['abdos'] = et(bande(.072 - az + .06 * np.clip(y - yo(400), -.2, 0)), bande(y - yo(462)), bande(yo(312) - y), devant, tronc)
M['obliques'] = et(bande(az - .078), bande(y - yo(425)), bande(yo(318) - y - .35 * (az - .12)), np.clip(.5 + (nx + .45) * 2.5, 0, 1), tronc)
trap = ou(bande(np.interp(y, [yo(335), yo(262), yo(212), yo(180), yo(150)], [0, .075, .135, .06, .04]) - az))
M['haut-du-dos'] = et(trap, 1 - ss(.25, .5, tete), np.clip(.5 + (.35 - nx) * 2.2, 0, 1), bande(y - yo(335)), bande(yo(158) - y), np.clip((.6 - bras) / .3, 0, 1))
M['dorsaux'] = et(np.clip(.5 + (.05 - nx) * 2.5, 0, 1), bande(yo(243) - y), bande(y - np.interp(az, [0, .05, .1, .16], [yo(385), yo(372), yo(345), yo(322)])),
                  1 - M['haut-du-dos'], tronc, bande(az - np.interp(y, [yo(385), yo(330)], [.045, .02])))
M['lombaires'] = et(dos, bande(.055 - az), bande(y - yo(418)), bande(yo(335) - y))
M['fessiers'] = et(tronc, np.clip(.5 + (.15 - nx) * 2.2, 0, 1), bande(ell(az - .078, y - yo(462), .1, .098, 2.6)))
M['flechisseurs-hanche'] = et(devant, tronc, bande(ell(az - .1 - .35 * (y - yo(455)), y - yo(455), .042, .075)))
JD = {}
for c, m in COTES:
    s = 1 if c == 'D' else -1
    ep, co, po, ha, ge, chv = (J(x + m) - ORIG for x in ('upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot'))
    JD[c] = dict(ep=ep, co=co, po=po, ha=ha, ge=ge, chv=chv)
    cote = np.where(z * s > 0, 1, 0)
    u = (co - ep) / np.linalg.norm(co - ep)
    front = np.array([1, 0, 0.]); front = front - u * front.dot(u); front /= np.linalg.norm(front)
    out = np.cross(u, front); out *= np.sign(out[1])
    nn = n - np.outer(n @ u, u); th = np.degrees(np.arctan2(nn @ front, nn @ out)); t = (P - ep) @ u
    pb = np.clip(poids('bras1' + c, 'bras2' + c, 'clavicule' + c) * 1.6, 0, 1) * cote
    delt = et(bande(t + .05), bande(.115 - t - .00035 * np.abs(th)), np.clip(pb * 1.2, 0, 1))
    pose = lambda k, m_: M.__setitem__(k, ou(M.get(k, np.zeros(N)), m_ * cote))
    pose('epaules-milieu', et(delt, ang(33 - np.abs(th))))
    pose('epaules-avant', et(delt, ang(th - 33), ang(118 - th)))
    pose('epaules-arriere', et(delt, ang(-th - 33), ang(118 + th)))
    haut_ = np.clip(poids('bras1' + c, 'bras2' + c, 'avbras1' + c) * 2, 0, 1)
    pose('biceps', et(bande(t - .105), bande(.232 - t), ang(th - 32), ang(150 - th), haut_))
    pose('triceps', et(bande(t - .1 + .00025 * np.abs(th)), bande(.225 - t), ou(ang(-th - 32), ang(th - 165)), haut_))
    f_ = (po - co) / np.linalg.norm(po - co); tf = (P - co) @ f_
    pose('avant-bras', et(bande(tf - .015), bande(.17 - tf), np.clip(poids('avbras1' + c, 'avbras2' + c) * 2.5, 0, 1)))
    v = (ge - ha) / np.linalg.norm(ge - ha); fr = np.array([1, 0, 0.]); fr -= v * fr.dot(v); fr /= np.linalg.norm(fr); la = np.cross(v, fr) 
    nn = n - np.outer(n @ v, v); th = np.abs(np.degrees(np.arctan2(nn @ la, nn @ fr))); tc = (P - ha) @ v
    pc = np.clip(poids('cuisse1' + c, 'cuisse2' + c, 'jambe1' + c) * 2, 0, 1)
    pose('quadriceps', et(bande(tc - .1), bande(.385 - tc), ang(88 - th), pc))
    pose('ischios', et(bande(tc - .125), bande(.395 - tc), ang(th - 112), pc))
    w_ = (chv - ge) / np.linalg.norm(chv - ge); tj = (P - ge) @ w_
    fr2 = np.array([1, 0, 0.]); fr2 -= w_ * fr2.dot(w_); fr2 /= np.linalg.norm(fr2); la2 = np.cross(w_, fr2)
    nn = n - np.outer(n @ w_, w_); th = np.abs(np.degrees(np.arctan2(nn @ la2, nn @ fr2)))
    pose('mollets', et(bande(tj - .035), bande(.265 - tj), ang(th - 78), np.clip(poids('jambe1' + c, 'jambe2' + c) * 2, 0, 1)))
ordre = [m['id'] for m in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data/muscles.json')))]
MM = np.stack([lisser(M[k], np.ones(N), 5, .5) for k in ordre], 1)
# léger relief : chaque muscle est un peu bombé, un sillon sépare les voisins
rel = lisser(ss(.35, 1, MM.max(1)), np.ones(N), 2)
P = P + n * (.005 * rel * (1 - .6 * short))[:, None]
short_s = lisser(np.clip(.5 + np.minimum(y + .15, .158 - y) / .03, 0, 1) * np.clip(poids('bassin', 'col1', 'cuisse1D', 'cuisse2D', 'cuisse1G', 'cuisse2G') * 1.5, 0, 1), np.ones(N), 1)
chauss = np.clip(piedw * 1.5, 0, 1) * np.clip(.5 + (sol + .095 - P[:, 1]) / .02, 0, 1)

# --- repos aux dimensions du squelette de l'appli
OS = dict(tronc=.5, epaule=.2, hanche=.1, bras=.29, avantBras=.27, cuisse=.43, jambe=.42, cou=.24)
joint, neuf, axe, ech = {}, {}, {}, {}
yE = (JD['D']['ep'][1] + JD['G']['ep'][1]) / 2; kT = (OS['tronc'] - .03 + 0) / yE       # épaule à tronc-0.03
UP = np.array([0, 1, 0.])
def os_(nom, j, nj, a=UP, k=1.): joint[nom], neuf[nom], axe[nom], ech[nom] = j, np.array(nj, float), a, k
os_('bassin', np.zeros(3), np.zeros(3), UP, kT)
for nm, mh in [('col1', 'spine04'), ('col2', 'spine03'), ('col3', 'spine02'), ('thorax', 'spine01')]:
    j = J(mh) - ORIG; os_(nm, j, [j[0], j[1] * kT, 0], UP, kT)
jc = J('neck01') - ORIG; dc = jc[1] - yE; os_('cou', jc, [jc[0], OS['tronc'] - .03 + dc, 0])
jt = J('head') - ORIG; os_('tete', jt, [jt[0], OS['tronc'] - .03 + jt[1] - yE, 0])
for c, m in COTES:
    s = 1 if c == 'D' else -1; d = JD[c]
    ep2 = np.array([d['ep'][0], OS['tronc'] - .03, OS['epaule'] * s]); cl = J('clavicle' + m) - ORIG
    os_('clavicule' + c, cl, [cl[0], cl[1] * kT, cl[2]])
    u = d['co'] - d['ep']; lu = np.linalg.norm(u); u /= lu; k = OS['bras'] / lu; co2 = ep2 + u * OS['bras']
    os_('bras1' + c, d['ep'], ep2, u, k); os_('bras2' + c, d['ep'], ep2, u, k)
    f_ = d['po'] - d['co']; lf = np.linalg.norm(f_); f_ /= lf; po2 = co2 + f_ * OS['avantBras']; k = OS['avantBras'] / lf
    os_('avbras1' + c, d['co'], co2, f_, k); os_('avbras2' + c, d['co'], co2, f_, k)
    os_('main' + c, d['po'], po2)
    for q in range(1, 6):
        for kk in range(1, 4):
            j = J(f'finger{q}-{kk}{m}') - ORIG; os_(f'doigt{q}{kk}{c}', j, po2 + (j - d['po']))
    ha2 = np.array([d['ha'][0], -.04, OS['hanche'] * s]); v = d['ge'] - d['ha']; lv = np.linalg.norm(v); v /= lv; ge2 = ha2 + v * OS['cuisse']
    os_('cuisse1' + c, d['ha'], ha2, v, OS['cuisse'] / lv); os_('cuisse2' + c, d['ha'], ha2, v, OS['cuisse'] / lv)
    w_ = d['chv'] - d['ge']; lw = np.linalg.norm(w_); w_ /= lw; ch2 = ge2 + w_ * OS['jambe']
    os_('jambe1' + c, d['ge'], ge2, w_, OS['jambe'] / lw); os_('jambe2' + c, d['ge'], ge2, w_, OS['jambe'] / lw)
    os_('pied' + c, d['chv'], ch2, UP, 1.08)
    to = (J('toe2-1' + m) + J('toe4-1' + m)) / 2 - ORIG; os_('orteils' + c, to, ch2 + (to - d['chv']) * [1, 1.08, 1], UP, 1.08)
Q = np.zeros_like(P)
for i, nm in enumerate(noms):
    r_ = P - joint[nm]; Q += Wm[:, [i]] * (neuf[nm] + r_ + (ech[nm] - 1) * np.outer(r_ @ axe[nm], axe[nm]))
# clavicule / épaule : le bout de la clavicule suit l'épaule
P2 = Q
sole = {c: P2[(poids('pied' + c, 'orteils' + c) > .5), 1].min() - neuf['pied' + c][1] for c in 'DG'}
print('hauteur cheville', sole, 'taille', np.ptp(P2[:, 1]), 'kT', kT)

NR = normales(P2); 
# --- tête de mannequin : forme lisse sans traits, à la place du visage
ctr = centreTete + (neuf['tete'] - joint['tete'])
def sdf(q):
    e = lambda c, r: (np.linalg.norm((q - c) / r, axis=-1) - 1) * min(r)
    def u(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
    d_ = u(e([-.006, .004, 0], [.103, .088, .076]), e([.03, -.058, 0], [.064, .068, .05]), .05)
    return u(d_, e([.097, -.024, 0], [.016, .034, .013]), .022)
nl, nc = 30, 44; la_ = np.pi * (np.arange(nl) + .5) / nl; lo = 2 * np.pi * np.arange(nc) / nc
LA, LO = np.meshgrid(la_, lo, indexing='ij'); D_ = np.stack([np.sin(LA) * np.cos(LO), np.cos(LA), np.sin(LA) * np.sin(LO)], -1).reshape(-1, 3)
D_ = np.r_[D_, [[0, 1, 0], [0, -1, 0]]]; ra, rb = np.zeros(len(D_)), np.full(len(D_), .2)
for _ in range(40):
    mi = (ra + rb) / 2; dedans = sdf(D_ * mi[:, None]) < 0; ra = np.where(dedans, mi, ra); rb = np.where(dedans, rb, mi)
Hp = D_ * ra[:, None]; g_ = np.stack([sdf(Hp + e) - sdf(Hp - e) for e in np.eye(3) * 1e-4], -1); g_ /= np.linalg.norm(g_, axis=1, keepdims=True)
ht = []
for i in range(nl - 1):
    for j in range(nc):
        a_, b_, c2, d2 = i * nc + j, i * nc + (j + 1) % nc, (i + 1) * nc + j, (i + 1) * nc + (j + 1) % nc
        ht += [[a_, b_, c2], [b_, d2, c2]]
for j in range(nc): ht += [[nl * nc, (j + 1) % nc, j], [nl * nc + 1, (nl - 1) * nc + j, (nl - 1) * nc + (j + 1) % nc]]
ht = np.array(ht); fn = np.cross(Hp[ht[:, 1]] - Hp[ht[:, 0]], Hp[ht[:, 2]] - Hp[ht[:, 0]]); inv = (fn * g_[ht[:, 0]]).sum(1) < 0; ht[inv] = ht[inv][:, ::-1]
# le haut du cou rentre dans la tête
fr_ = np.zeros(N); base_ = P2 - ctr
for k in np.linspace(0, .75, 31): fr_ = np.where((sdf(base_ * (1 - fr_[:, None])) > -.006) & (tete > .05), k, fr_)
P2 = ctr + base_ * (1 - (fr_ * ss(.22, .5, tete))[:, None]); NR = normales(P2)
tri = tri[~((tete[tri] > .55).all(1))]
util = np.unique(tri); nouveau = np.full(N, -1); nouveau[util] = np.arange(len(util)); tri = nouveau[tri]; K = len(util); H = len(Hp)
P2 = np.r_[P2[util], Hp + ctr]; NR = np.r_[NR[util], g_]; tri = np.r_[tri, ht + K]
wh = np.zeros((H, Wm.shape[1])); wh[:, iN['tete']] = 1; Wm = np.r_[Wm[util], wh]; MM = np.r_[MM[util], np.zeros((H, MM.shape[1]))]
short_s = np.r_[short_s[util], np.zeros(H)]; chauss = np.r_[chauss[util], np.zeros(H)]; N = K + H; print('sommets', N, 'triangles', len(tri))
# --- mains : axes
infos = {}
for c, m in COTES:
    po2 = neuf['main' + c]; idx_, maj_, aur = (neuf[f'doigt{q}1{c}'] for q in (2, 3, 5))
    d = maj_ - po2; d /= np.linalg.norm(d); p = np.cross(idx_ - po2, aur - po2); p -= d * p.dot(d); p /= np.linalg.norm(p)
    bout = neuf[f'doigt33{c}'] - maj_
    if p.dot(bout) < 0: p = -p                        # la paume est du côté où les doigts se replient
    infos[c] = dict(doigts=d.tolist(), paume=p.tolist())
    o = neuf['orteils' + c] - neuf['pied' + c]; o[1] = 0; infos[c]['pied'] = (o / np.linalg.norm(o)).tolist()
idx4 = np.argsort(-Wm, 1)[:, :4]; w4 = np.take_along_axis(Wm, idx4, 1); w4 /= w4.sum(1, keepdims=True)
m2 = np.argsort(-MM, 1)[:, :2]; mw = np.take_along_axis(MM, m2, 1)
json.dump(dict(os=noms, joints={k: np.round(v, 5).tolist() for k, v in neuf.items()}, muscles=ordre, mains=infos, sommets=N, triangles=len(tri)), open(f'{SORTIE}/corps.json', 'w'), indent=1)
q8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype('u1')
ech_ = 1.2
with open(f'{SORTIE}/corps.bin', 'wb') as f:
    f.write(np.round(P2 / ech_ * 32767).astype('<i2').tobytes()); f.write(np.round(np.c_[NR, np.zeros(N)] * 127).astype('i1').tobytes()); f.write(idx4.astype('u1').tobytes()); f.write(q8(w4).tobytes())
    f.write(m2.astype('u1').tobytes()); f.write(q8(mw).tobytes()); f.write(q8(np.stack([short_s, chauss], 1)).tobytes()); f.write(tri.astype('<u2').tobytes())
if '--vue' in sys.argv:
    cols = np.array([[.9,.3,.3],[.95,.6,.2],[1,.85,.2],[.8,.5,.1],[.3,.7,1],[.3,.9,.5],[.7,.5,.9],[.2,.5,.9],[.9,.4,.7],[.5,.8,.8],[.95,.35,.2],[.95,.75,.4],[.8,.3,.6],[.3,.6,.9],[.4,.8,.4],[.9,.7,.3],[.6,.9,.9]])
    m = ss(.4, .6, mw[:, :1]); col = (1 - m) * .7 + m * cols[m2[:, 0]]
    cl = ss(.4, .6, short_s)[:, None] * .6; col = col * (1 - cl); cl = ss(.4, .6, chauss)[:, None] * .7; col = col * (1 - cl)
    json.dump({'pos': P2.round(4).ravel().tolist(), 'idx': tri.ravel().tolist(), 'nor': NR.round(3).ravel().tolist(), 'col': col.round(3).ravel().tolist(), 'vues': [[1, 0, 0], [0, 0, 1], [-1, 0, 0]], 'centre': [0, -.02, 0]}, open('v1.json', 'w'))
