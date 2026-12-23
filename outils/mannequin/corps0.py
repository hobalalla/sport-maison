import numpy as np, json
def charger():
    V=[];F=[];g=None
    for l in open('base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f ') and g=='body':
            F.append([int(x.split('/')[0])-1 for x in l.split()[1:]])
    V=np.array(V);
    def cible(f,w):
        for l in open(f):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
    for e in ('caucasian','african','asian'): cible(f'{e}-male-young.target',1/3)
    cible('universal-male-young-averagemuscle-averageweight.target',.45); cible('universal-male-young-maxmuscle-averageweight.target',.55)
    cible('male-young-averagemuscle-averageweight-idealproportions.target',.45*.7); cible('male-young-maxmuscle-averageweight-idealproportions.target',.55*.7)
    return V,F
if __name__=='__main__':
    V,F=charger()
    s=json.load(open('default.mhskel'))
    J=lambda n: V[s['joints'][n]].mean(0)
    B=s['bones']
    print('taille',np.ptp(V[:13380,1]), V[:13380].min(0),V[:13380].max(0), len(F))
    for b in ['root','spine05','spine04','spine03','spine02','spine01','neck01','neck02','neck03','head','clavicle.R','shoulder01.R','upperarm01.R','upperarm02.R','lowerarm01.R','lowerarm02.R','wrist.R','finger2-1.R','finger3-1.R','finger5-1.R','finger1-1.R','pelvis.R','upperleg01.R','upperleg02.R','lowerleg01.R','lowerleg02.R','foot.R','toe1-1.R','toe3-1.R']:
        x=B[b]; print(b,x['parent'],J(x['head']).round(3),J(x['tail']).round(3),x.get('rotation_plane'))
    print(max(max(f) for f in F))
