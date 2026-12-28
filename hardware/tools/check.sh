#!/bin/sh
# Regenerate the schematic, run KiCad 8 ERC, print the netlist, export PDF + BOM.
# Usage: sh check.sh [dir-for-preview-pngs]
set -e
cd "$(dirname "$0")"
K="/c/Program Files/KiCad/8.0/bin/kicad-cli.exe"
T="${1:-.}"
python gen_schematic.py
"$K" sch erc --severity-all -o "$T/erc.rpt" ../ir_blaster.kicad_sch | tail -1
tail -n +5 "$T/erc.rpt"
"$K" sch export netlist --format kicadsexpr -o "$T/irb.net" ../ir_blaster.kicad_sch >/dev/null
python - "$T/irb.net" <<'EOF'
import re, sys
t = open(sys.argv[1], encoding='utf-8').read()
nets = t[t.index('(nets'):]
for m in re.finditer(r'\(net \(code "\d+"\) \(name "([^"]+)"\)(.*?)(?=\(net \(code|\Z)', nets, re.S):
    nodes = re.findall(r'\(node \(ref "([^"]+)"\) \(pin "([^"]+)"\)', m.group(2))
    if not m.group(1).startswith('unconnected'):
        print(m.group(1), '=', ' '.join(f'{r}.{p}' for r, p in nodes))
EOF
"$K" sch export pdf -o ../ir_blaster_schematic.pdf ../ir_blaster.kicad_sch >/dev/null
"$K" sch export bom -o ../bom.csv --fields 'Reference,Value,Footprint,${QUANTITY}' --labels 'Refs,Value,Footprint,Qty' --group-by Value,Footprint ../ir_blaster.kicad_sch >/dev/null
rm -rf __pycache__ "$T/erc.rpt" "$T/irb.net"
