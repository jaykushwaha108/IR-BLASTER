"""Tiny helpers to pull symbols out of the stock KiCad 8 libraries."""
import re
from pathlib import Path

SYMBOL_DIR = Path(r"C:\Program Files\KiCad\8.0\share\kicad\symbols")
_cache = {}


def _lib_text(lib):
    if lib not in _cache:
        _cache[lib] = (SYMBOL_DIR / f"{lib}.kicad_sym").read_text(encoding="utf-8")
    return _cache[lib]


def _block(text, start):
    """Return the balanced s-expression starting at text[start] == '('."""
    depth, i, in_str = 0, start, False
    while i < len(text):
        c = text[i]
        if in_str:
            if c == "\\":
                i += 1
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
        i += 1
    raise ValueError("unbalanced")


def raw_symbol(lib, name):
    text = _lib_text(lib)
    m = re.search(r'\n\t\(symbol "%s"' % re.escape(name), text)
    if not m:
        raise KeyError(f"{lib}:{name}")
    return _block(text, m.start() + 2)


def _top_properties(block):
    """Top-level (property ...) blocks of a symbol, keyed by property name."""
    props, i = {}, 0
    for m in re.finditer(r'\n\t\t\(property "([^"]+)"', block):
        props[m.group(1)] = _block(block, m.start() + 3)
    return props


def flat_symbol(lib, name):
    """Symbol text renamed to 'lib:name', with any (extends ...) resolved."""
    block = raw_symbol(lib, name)
    m = re.search(r'\(extends "([^"]+)"\)', block)
    if m:
        parent = m.group(1)
        pblock = flat_symbol(lib, parent).replace(f'(symbol "{lib}:{parent}"', f'(symbol "{parent}"', 1)
        child_props = _top_properties(block)
        for key, ptxt in _top_properties(pblock).items():
            if key in child_props:
                pblock = pblock.replace(ptxt, child_props[key])
        pblock = pblock.replace(f'(symbol "{parent}"', f'(symbol "{name}"', 1)
        pblock = re.sub(r'\(symbol "%s_(\d+)_(\d+)"' % re.escape(parent), r'(symbol "%s_\1_\2"' % name, pblock)
        block = pblock
    return block.replace(f'(symbol "{name}"', f'(symbol "{lib}:{name}"', 1)


PIN_RE = re.compile(
    r'\(pin\s+(\w+)\s+(\w+)\s*\(at\s+([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+))?\)\s*\(length\s+([-\d.]+)\)'
    r'(.*?)\(name\s+"([^"]*)".*?\(number\s+"([^"]*)"', re.S)


def pins(lib, name):
    """{number: dict(name, x, y, angle, etype, hidden)} in library coordinates."""
    out = {}
    for m in PIN_RE.finditer(flat_symbol(lib, name)):
        etype, _shape, x, y, ang, _length, mid, pname, num = m.groups()
        out[num] = dict(name=pname, x=float(x), y=float(y), angle=int(float(ang or 0)),
                        etype=etype, hidden="(hide yes)" in mid)
    return out


if __name__ == "__main__":
    import sys
    for spec in sys.argv[1:]:
        if spec.startswith("?"):
            lib, pat = spec[1:].split(":")
            names = re.findall(r'\n\t\(symbol "([^"]+)"', _lib_text(lib))
            print(lib, [n for n in names if re.search(pat, n, re.I)])
            continue
        lib, name = spec.split(":")
        print(f"== {spec}")
        for num, p in sorted(pins(lib, name).items(), key=lambda kv: (len(kv[0]), kv[0])):
            print(f"  {num:>4} {p['name']:<14} ({p['x']:>7}, {p['y']:>7}) a={p['angle']:<3} {p['etype']}{' hidden' if p['hidden'] else ''}")
