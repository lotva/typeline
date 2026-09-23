"""Export pinned gflanguages data as JSON for build.mjs."""
import sys, json
from importlib.metadata import version
from gflanguages import LoadLanguages
import unicodedata2 as unicodedata

if version('gflanguages') != '0.7.11':
    raise RuntimeError('Expected gflanguages 0.7.11; install tools/glyph-data/requirements.txt')
if unicodedata.unidata_version != '18.0.0':
    raise RuntimeError('Expected Unicode 18.0.0; install tools/glyph-data/requirements.txt')

langs = LoadLanguages()

def _is_range_endpoint(ch):
    return unicodedata.category(ch)[:1] in ('L', 'N')

def parse_chars(s, *, lang_id='', field=''):
    if not s: return []
    SKIP = {' ', '◌', '\u200c', '\u200d', '\u200f', '\ufeff'}
    tokens = []
    i = 0
    while i < len(s):
        c = s[i]
        if c == '{':
            end = s.find('}', i)
            if end < 0:
                loc = f'{lang_id}.{field}' if lang_id else field or 'exemplar'
                raise ValueError(f'Unclosed {{…}} sequence in {loc} at index {i}')
            seq = s[i+1:end].replace('◌', '')
            seq = ''.join(ch for ch in seq if ch not in SKIP)
            if seq: tokens.append(seq)
            i = end + 1
        elif c in SKIP:
            i += 1
        else:
            if (i + 2 < len(s) and s[i+1] == '-'
                    and _is_range_endpoint(s[i])
                    and _is_range_endpoint(s[i+2])):
                sc, ec = ord(s[i]), ord(s[i+2])
                if ec < sc:
                    loc = f'{lang_id}.{field}' if lang_id else field or 'exemplar'
                    raise ValueError(f'Descending range {s[i:i+3]!r} in {loc}')
                for cp in range(sc, ec + 1):
                    tokens.append(chr(cp))
                i += 3
                continue
            tokens.append(c)
            i += 1
    return tokens

min_pop = int(sys.argv[1]) if len(sys.argv) > 1 else 0
out = {}

for lang_id, lang in langs.items():
    ec = lang.exemplar_chars
    if not (ec and ec.base): continue
    if min_pop > 0 and (not lang.population or lang.population < min_pop): continue

    out[lang_id] = {
        'name':         lang.name or lang_id,
        'script':       lang.script or '',
        'population':   lang.population or 0,
        'base':         parse_chars(ec.base, lang_id=lang_id, field='base'),
        'auxiliary':    parse_chars(ec.auxiliary or '', lang_id=lang_id, field='auxiliary'),
        'marks':        parse_chars(ec.marks or '', lang_id=lang_id, field='marks'),
        'punctuation':  parse_chars(ec.punctuation or '', lang_id=lang_id, field='punctuation'),
        'numerals':     parse_chars(ec.numerals or '', lang_id=lang_id, field='numerals'),
        'not_required': parse_chars(getattr(ec, 'not_required', None) or '', lang_id=lang_id, field='not_required'),
    }

print(json.dumps(out, ensure_ascii=False))
sys.stderr.write(f"{len(out)} languages exported; {len(langs) - len(out)} have no base exemplar\n")
