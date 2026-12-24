#!/usr/bin/env python3
"""Собирает src/data/*.json из открытых справочников.

pip install mendeleev chemicals rdkit
  mendeleev — NIST ASD (энергии ионизации), AME/NUBASE (нуклиды), радиусы Пюкко
  chemicals — CRC, DIPPR, ATcT (Tпл, Tкип, критические точки, ΔHf, S°)
  rdkit     — трёхмерная геометрия молекул (ETKDG + MMFF94)
"""
import sqlite3, json, os, re, math, sys
import mendeleev, chemicals
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem
RDLogger.DisableLog('rdApp.*')
sys.path.insert(0, os.path.dirname(__file__))
from names_ru import NAMES, ORIGIN, LINES
from molecules import MOLECULES
from reactions import R as REACTIONS
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
db = sqlite3.connect(os.path.join(os.path.dirname(mendeleev.__file__), 'elements.db'))
q = lambda s, *a: db.execute(s, a).fetchall()
def dump(name, obj):
    p = os.path.join(OUT, name)
    json.dump(obj, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{name}: {os.path.getsize(p)/1024:.0f} КБ')

# ---------------------------------------------------------------- элементы
SERIES = {r[0]: r[1] for r in q('select id,name from series')}
PREF = {6: 'graphite', 15: 'white', 16: 'rhombic', 34: 'gray', 50: 'white'}
els = []
for (z, sym, w, en, ea, r1, r2, r3, rv, col, ec, lat, a0, dens, year, grp, per, ser, block) in q(
    'select atomic_number,symbol,atomic_weight,en_pauling,electron_affinity,covalent_radius_pyykko,covalent_radius_pyykko_double,'
    'covalent_radius_pyykko_triple,vdw_radius,jmol_color,electronic_configuration,lattice_structure,lattice_constant,density,'
    'discovery_year,group_id,period,series_id,block from elements order by atomic_number'):
    pts = q('select boiling_point,melting_point,allotrope,critical_temperature,critical_pressure from phasetransitions where atomic_number=?', z)
    pt = next((p for p in pts if p[2] and p[2].startswith(PREF.get(z, '???'))), pts[0] if pts else (None,)*5)
    ie = [round(e, 3 if e < 100 else 1) for (_, e) in q('select ion_charge,ionization_energy from ionizationenergies where atomic_number=? order by ion_charge', z)]
    ox = sorted(o for (o,) in q("select oxidation_state from oxidationstates where atomic_number=? and category='main'", z))
    els.append(dict(z=z, s=sym, n=NAMES[z-1], w=round(w, 3), en=en, ea=round(ea, 3) if ea else 0,
        r=[round(x/100, 2) if x else 0 for x in (r1, r2, r3)], rv=round(rv/100, 2) if rv else 2.2,
        c=(col or '#e05c8a'), ec=ec, lat=lat, den=dens, y=year, g=grp, p=per, ser=SERIES[ser], b=block,
        tm=round(pt[1], 1) if pt[1] else None, tb=round(pt[0], 1) if pt[0] else None,
        ie=ie, ox=ox, o=ORIGIN[z], l=LINES.get(z)))
els[5]['tm'], els[5]['tb'] = 4098, 4098      # графит возгоняется
els[32]['tb'] = 887                          # мышьяк возгоняется
dump('elements.json', els)

# ---------------------------------------------------------------- нуклиды
YEAR = 31556926.
U = dict(ysec=1e-24, zsec=1e-21, asec=1e-18, psec=1e-12, nsec=1e-9, usec=1e-6, msec=1e-3, sec=1, minute=60, hour=3600, day=86400,
         year=YEAR, kyear=1e3*YEAR, Myear=1e6*YEAR, Gyear=1e9*YEAR, Tyear=1e12*YEAR, Pyear=1e15*YEAR, Eyear=1e18*YEAR, Zyear=1e21*YEAR, Yyear=1e24*YEAR)
MODES = {'B-': 'b', 'B+': 'e', 'EC': 'e', 'EC+B+': 'e', 'e+': 'e', 'A': 'a', 'SF': 'f', 'n': 'n', 'p': 'p', '2n': '2n', '2p': '2p', 'B-n': 'bn', 'B-2n': 'b2n', 'B+p': 'ep', '2B-': '2b', 'B-A': 'ba', 'B+A':'ea'}
nuc = {}
for (iid, z, a, mass, ab, hl, unit, rad) in q('select id,atomic_number,mass_number,mass,abundance,half_life,half_life_unit,is_radioactive from isotopes order by atomic_number,mass_number'):
    if not rad and not ab: continue                                # за границей нуклонной стабильности
    ex = round((mass - a) * 931494.10242 / 1000, 3)              # избыток массы, МэВ
    modes = {}
    for (md, inten, notseen) in q('select mode,intensity,is_allowed_not_observed from isotopedecaymodes where isotope_id=?', iid):
        c = MODES.get(md)
        if c and not notseen: modes[c] = max(modes.get(c, 0), inten if inten is not None else 0.0)
    if not modes:                                                  # распад разрешён, но не измерен
        for (md, inten, _) in q('select mode,intensity,is_allowed_not_observed from isotopedecaymodes where isotope_id=?', iid):
            c = MODES.get(md)
            if c in ('b', 'e', 'a', 'f'): modes[c] = 50.
    top = max(modes.values(), default=0)
    if top >= 99.5: modes = {k: v for k, v in modes.items() if v == top}
    elif top == 0 and modes: modes = {k: 100 for k in list(modes)[:1]}
    else: modes = {k: v for k, v in modes.items() if v > .5}
    t = 0 if not rad else (hl * U[unit] if hl and unit else 1e-3)
    if rad and t > 1e18 * YEAR and ab: t = 0                       # практически стабильны
    nuc.setdefault(z, []).append([a, ex, float(f'{t:.4g}'), round(ab, 4) if ab else 0, ''.join(f'{k}{v:.3g},' for k, v in modes.items()).rstrip(',') if t else ''])
dump('nuclides.json', nuc)

# ---------------------------------------------------------------- молекулы
def thermo(m):
    c, o = m['cas'], {}
    g = lambda f: (lambda v: v if v is None else float(v))(f(c))
    o['tm'] = m.get('Tm', g(chemicals.Tm)); o['tb'] = m.get('Tb', g(chemicals.Tb))
    o['tc'] = g(chemicals.Tc); o['pc'] = g(chemicals.Pc)
    hv = chemicals.phase_change.Hvap_data_CRC
    o['hv'] = float(hv.at[c, 'HvapTb']) if c in hv.index and hv.at[c, 'HvapTb'] == hv.at[c, 'HvapTb'] else None
    return o
METALS = {3, 4, 11, 12, 13, 19, 20, 22, 25, 26, 29, 30, 47, 74, 80, 82, 92, 2, 18, 36, 54}
def parse(mol):
    atoms = [[a.GetAtomicNum(), a.GetFormalCharge()] for a in mol.GetAtoms()]
    k = Chem.Mol(mol); Chem.Kekulize(k, clearAromaticFlags=True)
    bonds = [[b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble()), int(mol.GetBondWithIdx(i).GetIsAromatic())] for i, b in enumerate(k.GetBonds())]
    return atoms, bonds, None, any(z in METALS for z, _ in atoms)
def fullerene():
    """Усечённый икосаэдр: 60 вершин, связи 6-6 (1,40 Å) двойные, 5-6 (1,45 Å) одинарные."""
    f = (1 + 5**.5)/2; pts = set()
    for (a, b, c) in ((0, 1, 3*f), (1, 2+f, 2*f), (f, 2, 2*f+1)):
        for sa in (1, -1):
            for sb in (1, -1):
                for sc in (1, -1):
                    v = (sa*a, sb*b, sc*c)
                    for i in range(3): pts.add(tuple(round(v[(j+i) % 3] + 0., 6) for j in range(3)))
    pts = sorted(pts); assert len(pts) == 60
    k = 1.43/2; nb = [[j for j in range(60) if j != i and math.dist(pts[i], pts[j]) < 2.01] for i in range(60)]
    def pent(i, j):  # лежит ли ребро в пятиугольнике
        return any(m != i and any(n != j and set(nb[m]) & set(nb[n]) - {i, j} for n in nb[i] if n != j) for m in nb[j] if m != i)
    bonds = [[i, j, 1 if pent(i, j) else 2, 1] for i in range(60) for j in nb[i] if j > i]
    assert len(bonds) == 90 and sum(b[2] == 2 for b in bonds) == 30, (len(bonds), sum(b[2] == 2 for b in bonds))
    return [[6, 0]]*60, bonds, [round(v*k, 2) for p in pts for v in p]
VOLATILE = 700   # ниже этой температуры кипения берём газовые ΔHf и S
SOLID_S = {}
mols, warn = [], []
for m in MOLECULES:
    if m['smi'] == 'C60': mol = None
    else:
        mol = Chem.MolFromSmiles(m['smi'])
        if mol is None:                    # RDKit не верит в валентность II у криптона
            mol = Chem.MolFromSmiles(m['smi'], sanitize=False); mol.UpdatePropertyCache(strict=False)
        else: mol = Chem.AddHs(mol)
    if mol is None: atoms, bonds, xyz = fullerene(); METAL = True
    else: atoms, bonds, xyz, METAL = parse(mol)
    if len(atoms) > 2 and not METAL and m['id'] not in ('SF4', 'PCl5', 'SF6'):
        if AllChem.EmbedMolecule(mol, randomSeed=7) == 0:
            try: AllChem.MMFFOptimizeMolecule(mol, maxIters=2000)
            except Exception: pass
            cf = mol.GetConformer(); P = [cf.GetAtomPosition(i) for i in range(len(atoms))]
            cx, cy, cz = (sum(getattr(p, ax) for p in P)/len(P) for ax in 'xyz')
            xyz = [round(v, 2) for p in P for v in (p.x-cx, p.y-cy, p.z-cz)]
        else: warn.append(('нет геометрии', m['id']))
    t = thermo(m)
    c = m['cas']
    st = m.get('st'); hf = m.get('Hf'); s = m.get('S')
    if m['tag'] != 'ион' and (hf is None or s is None):
        cand = {'g': (chemicals.Hfg(c), chemicals.S0g(c)), 's': (chemicals.Hfs(c), chemicals.S0s(c)), 'l': (chemicals.Hfl(c), chemicals.S0l(c))}
        order = [st] if st else (['g', 's', 'l'] if (t['tb'] or 9999) < VOLATILE else ['s', 'l', 'g'])
        for x in order:
            H, S = cand[x]
            if hf is not None: H = hf*1000
            if s is not None: S = s
            if H is not None and S is not None: st, hf, s = x, round(H/1000, 1), round(S, 1); break
    if m['tag'] != 'ион' and (hf is None or s is None or st is None): warn.append(('нет термодинамики', m['id'], hf, s, {k: v for k, v in cand.items()}))
    if m['tag'] != 'ион' and (t['tm'] is None or t['tb'] is None): warn.append(('нет Tпл/Tкип', m['id'], t))
    e = dict(id=m['id'], n=m['name'], tag=m['tag'], t=m['note'], a=atoms, b=bonds)
    if xyz: e['xyz'] = xyz
    if m['tag'] != 'ион':
        e.update(tm=round(t['tm'], 1) if t['tm'] else None, tb=round(t['tb'], 1) if t['tb'] else None, hf=hf, s0=s, st=st)
        if t['tc']: e['tc'] = round(t['tc'], 1)
        if t['pc']: e['pc'] = round(t['pc']/101325, 1)
        if t['hv']: e['hv'] = round(t['hv']/1000, 2)
    for kk, v in (('Tdec', 'td'), ('sub', 'sub')):
        if kk in m: e[v] = m[kk]
    mols.append(e)
dump('molecules.json', mols)
byid = {m['id']: m for m in mols}

# ---------------------------------------------------------------- реакции
S_EL = dict(C=5.7, S=32.1, Fe=27.3, Na=51.3, K=64.7, Li=29.1, Mg=32.7, Ca=41.6, Al=28.3, Si=18.8, Ti=30.7, Cu=33.2, Zn=41.6, Hg=75.9, Mn=32.0, Pb=64.8, Ag=42.6, W=32.6, U=50.2, B=5.9, Xe=169.7, Kr=164.1)
def side(s):
    out = {}
    for t in s.split('+'):
        n, i = re.match(r'\s*(\d*)\s*([A-Za-z]\w*)\s*$', t).groups(); out[i] = int(n or 1)
    return out
ZS = {e['s']: e['z'] for e in els}
def comp(i):
    d = {}
    for z in ([a[0] for a in byid[i]['a']] if i in byid else [ZS[i]]): d[z] = d.get(z, 0) + 1
    return d
def th(i, st):
    if i not in byid: return 0., S_EL[i], i in ('Xe', 'Kr')
    b = byid[i]
    if isinstance(st, tuple): return st[0], st[1], False        # раствор: (ΔHf, S)
    if st and st != b['st']:
        c = next(m['cas'] for m in MOLECULES if m['id'] == i)
        H, S = {'l': (chemicals.Hfl(c), chemicals.S0l(c)), 'g': (chemicals.Hfg(c), chemicals.S0g(c)), 's': (chemicals.Hfs(c), chemicals.S0s(c))}[st]
        return H/1000, S, st == 'g'
    return b['hf'], b['s0'], b['st'] == 'g'
rx = []
for r in REACTIONS:
    L, Rr = map(side, r['eq'].split('>'))
    tot = [{}, {}]
    dH = dS = 0.; dn = 0
    for k, (sd, sg) in enumerate(((L, -1), (Rr, 1))):
        for i, n in sd.items():
            for z, c in comp(i).items(): tot[k][z] = tot[k].get(z, 0) + c*n
            H, S, gas = th(i, r.get('st', {}).get(i)); dH += sg*n*H; dS += sg*n*S; dn += sg*n*gas
    assert tot[0] == tot[1], ('не уравнено', r['eq'], tot)
    e = dict(l=L, r=Rr, n=r['name'], dH=round(dH, 1), dS=round(dS, 1), dn=dn)
    if r['note']: e['t'] = r['note']
    for k in ('Tk', 'cat', 'Tc', 'P', 'spark', 'nog', 'rev', 'only', 'Tmax', 'Pmax', 'w'):
        if r.get(k) is not None and r.get(k) != 0: e[k] = r[k]
    rx.append(e)
dump('reactions.json', rx)
for w in warn: print('!', *w)
if '-v' in sys.argv:
    for e in rx:
        teq = e['dH']*1000/e['dS'] if e['dS'] else 0
        print(f"{e['n'][:38]:38} dH={e['dH']:8} dS={e['dS']:7} dn={e['dn']:3} Teq={teq:7.0f} Tk={e.get('Tk')} Tc={e.get('Tc')}")
    for m in mols: print(m['id'], m.get('tm'), m.get('tb'), m.get('hf'), m.get('s0'), m.get('st'), m.get('td'), 'xyz' in m)
