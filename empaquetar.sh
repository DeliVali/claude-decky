#!/bin/bash
# Crea out/claude-ally.zip con la estructura que espera Decky.
set -e; cd "$(dirname "$0")"; rm -rf out; mkdir -p out/claude-ally/dist
cp dist/index.js out/claude-ally/dist/; cp -r bin main.py plugin.json package.json LICENSE README.md out/claude-ally/
python3 - <<'PY'
import os,zipfile
z=zipfile.ZipFile('out/claude-ally.zip','w',zipfile.ZIP_DEFLATED)
for d,_,f in sorted(os.walk('out/claude-ally')):
    for n in sorted(f): p=os.path.join(d,n); z.write(p,os.path.relpath(p,'out'))
PY
rm -r out/claude-ally
