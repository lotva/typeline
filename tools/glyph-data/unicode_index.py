"""Build the glyph index from pinned Unicode 18.0.0 data."""

import bisect
import hashlib
import json
import re
import sys
from pathlib import Path

import unicodedata2 as unicodedata


UNICODE_VERSION = '18.0.0'
SCRIPTS_SHA256 = '0071fd81b6aeae25f6e8bce8efec3066a6476a91b49bdb2f52dc76e817862a6a'
SCRIPTS_FILE = Path(__file__).with_name('Scripts-18.0.0.txt')

if unicodedata.unidata_version != UNICODE_VERSION:
    raise RuntimeError(f'Expected Unicode {UNICODE_VERSION}; install tools/glyph-data/requirements.txt')

script_data = SCRIPTS_FILE.read_bytes()
if hashlib.sha256(script_data).hexdigest() != SCRIPTS_SHA256:
    raise RuntimeError(f'{SCRIPTS_FILE.name} differs from the pinned Unicode release')

SCRIPTS = {
    'Latin': 'latin', 'Cyrillic': 'cyrillic', 'Greek': 'greek',
    'Armenian': 'armenian', 'Georgian': 'georgian', 'Ethiopic': 'ethiopic',
    'Arabic': 'arabic', 'Hebrew': 'hebrew', 'Syriac': 'syriac',
    'Devanagari': 'devanagari', 'Bengali': 'bengali', 'Gurmukhi': 'gurmukhi',
    'Gujarati': 'gujarati', 'Oriya': 'oriya', 'Tamil': 'tamil',
    'Telugu': 'telugu', 'Kannada': 'kannada', 'Malayalam': 'malayalam',
    'Sinhala': 'sinhala', 'Thai': 'thai', 'Lao': 'lao',
    'Myanmar': 'myanmar', 'Khmer': 'khmer', 'Tibetan': 'tibetan',
    'Han': 'han', 'Hiragana': 'kana', 'Katakana': 'kana',
    'Hangul': 'hangul', 'Tifinagh': 'tifinagh', 'Adlam': 'adlam',
    'Javanese': 'javanese', 'Cherokee': 'cherokee', 'Yi': 'yi',
    'Mongolian': 'mongolian', 'Nandinagari': 'nandinagari',
    'Hanunoo': 'hanunoo', 'Tai_Tham': 'tai_tham',
    'Buginese': 'buginese', 'Thaana': 'thaana', 'Vai': 'vai',
    'Sunuwar': 'sunuwar', 'Nko': 'nko', 'Balinese': 'balinese',
    'Chakma': 'chakma', 'Ol_Chiki': 'ol_chiki', 'Batak': 'batak',
    'Bamum': 'bamum', 'Sundanese': 'sundanese',
    'Tangsa': 'tangsa', 'Toto': 'toto',
}

CATS = {
    'Lu': ('Letter', 'Uppercase'), 'Ll': ('Letter', 'Lowercase'),
    'Lt': ('Letter', 'Titlecase'), 'Lm': ('Letter', 'Modifier'),
    'Lo': ('Letter', 'Other'), 'Mn': ('Mark', 'Nonspacing'),
    'Mc': ('Mark', 'Spacing'), 'Me': ('Mark', 'Enclosing'),
    'Nd': ('Number', 'Decimal'), 'Nl': ('Number', 'Letter'),
    'No': ('Number', 'Other'), 'Pc': ('Punctuation', 'Connector'),
    'Pd': ('Punctuation', 'Dash'), 'Ps': ('Punctuation', 'Open'),
    'Pe': ('Punctuation', 'Close'), 'Pi': ('Punctuation', 'InitialQuote'),
    'Pf': ('Punctuation', 'FinalQuote'), 'Po': ('Punctuation', 'Other'),
    'Sm': ('Symbol', 'Math'), 'Sc': ('Symbol', 'Currency'),
    'Sk': ('Symbol', 'Modifier'), 'So': ('Symbol', 'Other'),
    'Zs': ('Separator', 'Space'), 'Cc': ('Other', 'Control'),
    'Cf': ('Other', 'Format'), 'Co': ('Other', 'PrivateUse'),
}

ranges = []
for line in script_data.decode('utf8').splitlines():
    match = re.match(r'^([0-9A-F]+)(?:\.\.([0-9A-F]+))?\s*;\s*([A-Za-z_]+)', line)
    if match:
        start, end, script = match.groups()
        ranges.append((int(start, 16), int(end or start, 16), SCRIPTS.get(script)))
ranges.sort()
starts = [start for start, _, _ in ranges]


def get_script(cp):
    index = bisect.bisect_right(starts, cp) - 1
    if index >= 0 and cp <= ranges[index][1]:
        return ranges[index][2]
    return None


out = []
for cp in range(0x0020, 0x40000):
    category = unicodedata.category(chr(cp))
    if category in ('Cn', 'Cs') or category not in CATS:
        continue
    cat, sub = CATS[category]
    out.append([cp, get_script(cp), cat, sub])

print(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
sys.stderr.write(f'{len(out)} Unicode {UNICODE_VERSION} records\n')
