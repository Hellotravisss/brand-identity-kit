#!/usr/bin/env python3
"""Collect a brand delivery into one folder + one zip, driven by a manifest.

Every part of the system is built by its own script first (logo pack, print files, templates,
digital kit, motion, manual). This only gathers the finished files, writes the read-me-first,
zips, and reports what is missing — so the bundle can be rebuilt by one command after any change.

Usage: bundle.py manifest.json [--version v2]

manifest.json:
{
  "name": "Brand-Delivery",                 # bundle name; the version is appended
  "root": "..",                             # sources are relative to this (relative to the manifest)
  "out": "12-delivery",                     # where the folder and zip go (relative to root)
  "readme": "readme.txt",                   # text file written as 00-READ-ME-FIRST.txt; {version} {date} filled in
  "skip": ["tools", "_tmp", "node_modules"],# folder names never copied
  "parts": [                                # [target folder, source file or folder, only these suffixes or null]
    ["01-Guidelines", "17-manual/Brand-Guidelines.pdf", null],
    ["02-Logo", "02-logo-pack", null],
    ["05-Print/PDF-for-printer", "14-print/pdf", [".pdf"]]
  ],
  "files": {                                # single files into one folder
    "07-Digital/Avatars": ["06-materials/avatar-light.png", "06-materials/avatar-light.svg"]
  }
}
"""
import argparse, datetime, json, pathlib, shutil, sys, zipfile


def copy(src, dst, exts, skip):
    n = 0
    if src.is_file():
        dst.mkdir(parents=True, exist_ok=True); shutil.copy2(src, dst / src.name); return 1
    for f in sorted(src.rglob('*')):
        rel = f.relative_to(src)
        if not f.is_file() or any(p in skip or p.startswith('.') for p in rel.parts):
            continue
        if exts and f.suffix.lower() not in exts:
            continue
        (dst / rel).parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, dst / rel); n += 1
    return n


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('manifest'); ap.add_argument('--version', default='v1')
    a = ap.parse_args()
    mf = pathlib.Path(a.manifest).resolve(); m = json.loads(mf.read_text())
    root = (mf.parent / m.get('root', '.')).resolve()
    out = root / m.get('out', 'delivery'); name = f"{m.get('name', 'Brand-Delivery')}-{a.version}"
    stage = out / name; skip = set(m.get('skip', [])) | {'.DS_Store'}
    if stage.exists(): shutil.rmtree(stage)
    missing, empty = [], []
    for target, src, exts in m.get('parts', []):
        p = root / src
        if not p.exists(): missing.append(src); continue
        if copy(p, stage / target, {e.lower() for e in exts} if exts else None, skip) == 0: empty.append(src)
    for target, files in m.get('files', {}).items():
        for f in files:
            p = root / f
            if not p.is_file(): missing.append(f); continue
            (stage / target).mkdir(parents=True, exist_ok=True); shutil.copy2(p, stage / target / p.name)
    if m.get('readme'):
        text = (mf.parent / m['readme']).read_text()
        (stage / '00-READ-ME-FIRST.txt').write_text(text.replace('{version}', a.version).replace('{date}', f'{datetime.date.today():%Y-%m-%d}'))
    if missing or empty:
        for s in missing: print('MISSING', s, file=sys.stderr)
        for s in empty: print('EMPTY  ', s, '(no files matched)', file=sys.stderr)
        sys.exit('bundle not written: fix the sources above first')
    z = out / f'{name}.zip'
    files = sorted(f for f in stage.rglob('*') if f.is_file())
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for f in files: zf.write(f, f.relative_to(out))
    with zipfile.ZipFile(z) as zf:                       # verify: every staged file is in the zip
        assert len(zf.namelist()) == len(files), 'zip is missing files'
    print(f'{len(files)} files  {z.stat().st_size / 1e6:.0f} MB  -> {z}')
    if z.stat().st_size > 25e6:
        print('over email limits: share by cloud link, or split with scripts/split_for_email.py')


if __name__ == '__main__':
    main()
