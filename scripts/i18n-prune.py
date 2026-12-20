# Removes translation keys (dot paths, one per line on stdin) from src/i18n/locales/{en,fr,ar}.ts, keeping the layout.
# An object whose keys are all removed is removed too. Usage: node scripts/i18n-unused.mjs --list | python scripts/i18n-prune.py
import re
import sys

paths = {l.strip() for l in sys.stdin if l.strip() and not l.startswith('unused keys')}


def spans(src):
    """Returns {path: (start, end, is_object, leaves)} for every key of the exported object literal."""
    out = {}
    i = src.index('{')
    stack = []  # (path_prefix, key, key_start)
    path = []
    n = len(src)
    pos = i + 1
    depth_keys = [[]]

    def skip_string(p):
        q = src[p]
        p += 1
        while src[p] != q:
            p += 2 if src[p] == '\\' else 1
        return p + 1

    def parse_object(p, prefix):
        # p just after '{'
        leaves = []
        while True:
            while src[p] in ' \t\r\n,':
                p += 1
            if src[p] == '}':
                return p + 1, leaves
            if src[p:p + 2] == '//':
                p = src.index('\n', p)
                continue
            ks = p
            if src[p] in '\'"':
                e = skip_string(p)
                key = src[p + 1:e - 1]
                p = e
            else:
                m = re.match(r'[\w$]+', src[p:])
                key = m.group(0)
                p += len(key)
            while src[p] in ' \t':
                p += 1
            assert src[p] == ':', (prefix, key, src[p:p + 30])
            p += 1
            while src[p] in ' \t\r\n':
                p += 1
            full = f'{prefix}{key}'
            if src[p] == '{':
                p, sub = parse_object(p + 1, full + '.')
                out[full] = (ks, p, True, sub)
                leaves.extend(sub)
            else:
                while src[p] not in ',}\n':
                    if src[p] in '\'"`':
                        p = skip_string(p)
                    else:
                        p += 1
                out[full] = (ks, p, False, [full])
                leaves.append(full)

    parse_object(pos, '')
    return out


for loc in ('en', 'fr', 'ar'):
    f = f'src/i18n/locales/{loc}.ts'
    src = open(f, encoding='utf8').read()
    sp = spans(src)
    remove = set(p for p in paths if p in sp)
    for p, (_, _, is_obj, leaves) in sp.items():
        if is_obj and leaves and all(l in remove for l in leaves):
            remove.add(p)
    # keep only topmost removals
    top = [p for p in remove if not any(p.startswith(q + '.') for q in remove)]
    for p in sorted(top, key=lambda x: sp[x][0], reverse=True):
        s, e, _, _ = sp[p]
        # swallow the trailing comma and spaces
        while e < len(src) and src[e] in ' \t':
            e += 1
        if e < len(src) and src[e] == ',':
            e += 1
        while e < len(src) and src[e] == ' ':
            e += 1
        src = src[:s] + src[e:]
    src = re.sub(r'\n[ \t]+\n', '\n', src)
    src = re.sub(r'[ \t]+\n', '\n', src)
    open(f, 'w', encoding='utf8').write(src)
    print(loc, 'removed', len(top), 'entries')
