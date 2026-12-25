"""Справочник известных веществ для каталога открытий.
Берёт маленькие нейтральные молекулы из базы пакета chemicals (данные PubChem и CAS), считает для каждой тот же ключ графа,
что и игра (src/core/graph.js: molKey), и складывает «ключ, название, номер CAS» в сжатый файл src/data/known.bin."""
import csv, gzip, os, re, sys
import chemicals
from rdkit import Chem, RDLogger
RDLogger.DisableLog('rdApp.*')
csv.field_size_limit(10 ** 8)
HEAVY, ATOMS = 12, 40

def h(s):
    x = 2166136261
    for c in s:
        x = ((x ^ ord(c)) * 16777619) & 0xffffffff
    if not x: return '0'
    o = ''
    while x: x, r = divmod(x, 36); o = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + o
    return o

def mol_key(zs, adj):
    n, lab = len(zs), [str(z) for z in zs]
    for _ in range(min(n, 12)): lab = [h(l + '|' + ','.join(sorted(lab[j] for j in adj[i]))) for i, l in enumerate(lab)]
    rows = []
    for i in range(n):
        d, q = {i: 0}, [i]
        for a in q:
            for b in adj[a]:
                if b not in d: d[b] = d[a] + 1; q.append(b)
        rows.append(h(','.join(sorted(f'{d[j]}:{lab[j]}' for j in d))))
    return h(';'.join(sorted(rows)))

def main(out):
    base, seen, clash = os.path.join(os.path.dirname(chemicals.__file__), 'Identifiers'), {}, 0
    for f in ('chemical identifiers pubchem small.tsv', 'Inorganic db.tsv', 'chemical identifiers example user db.tsv', 'chemical identifiers pubchem large.tsv'):
        for r in csv.reader(open(os.path.join(base, f), encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE):
            if len(r) < 9 or not r[4] or '.' in r[4]: continue
            m = Chem.MolFromSmiles(r[4])
            if m is None or not 1 < m.GetNumHeavyAtoms() + 1 or m.GetNumHeavyAtoms() > HEAVY or Chem.GetFormalCharge(m): continue
            if any(a.GetNumRadicalElectrons() or a.GetIsotope() or not a.GetAtomicNum() for a in m.GetAtoms()): continue
            m = Chem.AddHs(m)
            if not 1 < m.GetNumAtoms() <= ATOMS: continue
            k = mol_key([a.GetAtomicNum() for a in m.GetAtoms()], [[b.GetIdx() for b in a.GetNeighbors()] for a in m.GetAtoms()])
            iupac, common = r[7].strip(), r[8].strip()
            name = common if common and re.search('[a-z]{3}', common) and not re.search(r'\d{4}|^[a-z]{1,4}-?\d', common) and len(common) <= 34 else iupac or common
            if not name or len(name) > 60: continue
            if k in seen: continue                      # стереоизомеры для игры одно вещество: остаётся первый, самый известный
            seen[k] = (name, r[1].strip(), Chem.MolToSmiles(Chem.RemoveHs(m)), iupac)
    t = '\n'.join(f'{k}\t{v[0]}\t{v[1]}' for k, v in sorted(seen.items()))
    data = gzip.compress(t.encode(), 9, mtime=0)
    open(out, 'wb').write(data); print(len(seen), 'веществ,', len(t) // 1024, 'КБ, сжато', len(data) // 1024, 'КБ')
    if len(sys.argv) > 1: open(sys.argv[1], 'w').write('\n'.join('\t'.join((k, *v)) for k, v in seen.items()))      # для проверки названий

main(os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'known.bin'))
