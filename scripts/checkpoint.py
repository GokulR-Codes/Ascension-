#!/usr/bin/env python3
"""Create and VERIFY a checkpoint archive.   usage: python3 scripts/checkpoint.py NN [OUT_DIR]
Writes OUT_DIR/ASCENSION_CHECKPOINT_NN.zip, ASCENSION_LATEST.zip, ASCENSION_SOURCE.zip and copies the status docs.
A new archive is built under a temp name and verified BEFORE it replaces anything; previous checkpoints are never touched."""
import os, re, sys, shutil, zipfile, tempfile
N = sys.argv[1].zfill(2); OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.abspath(os.path.join(os.getcwd(), '..', 'ASCENSION_BACKUPS'))
ROOT = os.getcwd(); TOP = 'ascension'
SKIP_DIRS = {'node_modules', '.next', '.git', 'browser-verify-out', 'coverage', '.turbo'}
SKIP_FILES = {'.env', '.env.local', 'tsconfig.tsbuildinfo'}
SKIP_SUFFIX = ('.tsbuildinfo', '.log')
REQUIRED = ['package.json', 'package-lock.json', 'README.md', '.env.example', 'docs/AGENT_HANDOVER.md', 'docs/DEVELOPMENT_STATUS.md', 'docs/REMAINING_TASKS.md', 'docs/KNOWN_ISSUES.md', 'docs/CHANGELOG.md', 'docs/PROJECT_ARCHITECTURE.md', 'docs/IMPLEMENTATION_PROGRESS.md', 'SETUP_INSTRUCTIONS.md', 'src/lib/engine.ts', 'src/lib/timer.ts', 'src/lib/schema.ts', 'src/lib/storage.ts', 'src/app/AppProvider.tsx']
SECRET = re.compile(r'(sk-ant-[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(api[_-]?key|secret|password)\s*[:=]\s*["\'][^"\']{8,})', re.I)
def files():
    for d, ds, fs in os.walk(ROOT):
        ds[:] = [x for x in ds if x not in SKIP_DIRS]
        for f in fs:
            if f in SKIP_FILES or f.endswith(SKIP_SUFFIX): continue
            p = os.path.join(d, f); yield p, os.path.relpath(p, ROOT).replace(os.sep, '/')
def build(path, only=None):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for p, rel in sorted(files(), key=lambda x: x[1]):
            if only and not only(rel): continue
            z.write(p, f'{TOP}/{rel}')
def verify(path, need):
    with zipfile.ZipFile(path) as z:
        bad = z.testzip(); assert bad is None, f'corrupt entry {bad}'
        names = set(z.namelist())
        for r in need: assert f'{TOP}/{r}' in names, f'missing from archive: {r}'
        assert not any(n.endswith(('/.env',)) or '/node_modules/' in n for n in names), 'forbidden file in archive'
        for n in names:
            if n.endswith(('.ts', '.tsx', '.json', '.md', '.js', '.css', '.mjs', '.py', '.sh')) and not n.endswith('package-lock.json') and '/public/voice/' not in n:   # vendored eSpeak data (base64 blobs can contain 'AKIA...' runs: verified false positive); everything else is still scanned
                m = SECRET.search(z.read(n).decode('utf8', 'ignore'))
                assert not m, f'possible secret in {n}: {m.group(0)[:30]}'
        # freshness: archive copy of a key file equals the working tree
        for r in ('src/lib/schema.ts', 'docs/AGENT_HANDOVER.md'):
            assert z.read(f'{TOP}/{r}') == open(os.path.join(ROOT, r), 'rb').read(), f'stale content: {r}'
        return len(names)
os.makedirs(OUT, exist_ok=True); tmp = tempfile.mkdtemp()
full = os.path.join(tmp, 'full.zip'); src = os.path.join(tmp, 'src.zip')
build(full); n = verify(full, REQUIRED)
build(src, lambda r: not r.startswith('public/')); verify(src, [r for r in REQUIRED if not r.startswith('public/')])
cp = os.path.join(OUT, f'ASCENSION_CHECKPOINT_{N}.zip')
shutil.copy2(full, cp + '.tmp'); os.replace(cp + '.tmp', cp)
shutil.copy2(full, os.path.join(OUT, 'ASCENSION_LATEST.zip.tmp')); os.replace(os.path.join(OUT, 'ASCENSION_LATEST.zip.tmp'), os.path.join(OUT, 'ASCENSION_LATEST.zip'))
shutil.copy2(src, os.path.join(OUT, 'ASCENSION_SOURCE.zip'))
for name in ['DEVELOPMENT_STATUS', 'PROJECT_ARCHITECTURE', 'IMPLEMENTATION_PROGRESS', 'REMAINING_TASKS', 'AGENT_HANDOVER', 'KNOWN_ISSUES', 'CHANGELOG']: shutil.copy2(os.path.join(ROOT, 'docs', f'{name}.md'), os.path.join(OUT, f'{name}.md'))
shutil.copy2(os.path.join(ROOT, 'SETUP_INSTRUCTIONS.md'), os.path.join(OUT, 'SETUP_INSTRUCTIONS.md'))
with zipfile.ZipFile(cp) as z: assert z.testzip() is None
print(f'OK  checkpoint {N}: {n} files, {os.path.getsize(cp)//1024} KB -> {cp}')
for f in sorted(os.listdir(OUT)):
    if f.endswith('.zip'): print('   ', f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
