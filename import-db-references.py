"""Extract readable Zhouyi reference fields, without modifying either source DB."""
import hashlib
import json
import re
import sqlite3
import sys
from pathlib import Path
from decode_content import ContentDecoder, gaodao_parts

sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'base/assets/internal'
canonical = json.loads((ROOT / 'hexagram-data.json').read_text(encoding='utf-8'))
expected = {h['number']: h['lower'] * 10 + h['upper'] for h in canonical}
result = {'schemaVersion': 2, 'versions': {}}
decoder = ContentDecoder()
exports = ROOT / '资料库'
exports.mkdir(exist_ok=True)
line_prefixes = ['ONE','TWO','THREE','FOUR','FIVE','SIX']
gaodao_fields = ['GDGUA0','GDGUAONE','GDGUATWO','GDGUATHREE','GDGUAFOUR','GDGUAFIVE','GDGUASIX']

def plain(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError('Expected nonempty readable text')
    if re.fullmatch(r'[A-Fa-f0-9]{48,}', value.strip()):
        raise ValueError('Encoded content must not be presented as decoded text')
    return value.replace('\r\n', '\n').strip()

for code, filename, label in [('cn', 'ZHOUYI4.db', '简体'), ('tw', 'ZHOUYITW4.db', '繁體')]:
    path = SOURCE / filename
    before = hashlib.sha256(path.read_bytes()).hexdigest()
    with sqlite3.connect(path.as_uri() + '?mode=ro', uri=True) as db:
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA query_only=ON')
        if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise ValueError(f'Integrity check failed: {filename}')
        for table, key in [('T_FPR', 'PID'), ('T_GD', 'GDGUASN'), ('T_ICHANGE', 'GUASN')]:
            mapping = {r[0]: r[1] for r in db.execute(f'SELECT {key}, CR FROM {table}')}
            if mapping != expected:
                raise ValueError(f'Canonical mapping mismatch: {filename}/{table}')
        hexagrams = [
            {'number': r['PID'], 'code': r['CR'], 'sourceTitle': plain(r['GUANAME']),
             'upperLower': plain(r['GUAUPDOWN']), 'grade': plain(r['HOW']), 'summary': plain(r['WHAT']),
             'commentary': decoder.decode(r['GUACONTENT'])}
            for r in db.execute('SELECT PID,CR,GUANAME,GUAUPDOWN,HOW,WHAT,GUACONTENT FROM T_FPR ORDER BY PID')
        ]
        trigrams = [
            {'number': r['PID_LIKE'], 'name': plain(r['GUANAME']), 'text': plain(r['WHATLIKE']),
             'categories': decoder.categories[code][r['PID_LIKE']]['text']}
            for r in db.execute('SELECT PID_LIKE,GUANAME,WHATLIKE FROM T_GUALIKE WHERE PID_LIKE BETWEEN 1 AND 8 ORDER BY PID_LIKE')
        ]
        if [t['number'] for t in trigrams] != list(range(1, 9)):
            raise ValueError('Expected eight trigram entries')
        note = db.execute('SELECT WHATLIKE FROM T_GUALIKE WHERE PID_LIKE=9').fetchone()
        ichange = {r['GUASN']: r for r in db.execute('SELECT * FROM T_ICHANGE')}
        gaodao = {r['GDGUASN']: r for r in db.execute('SELECT * FROM T_GD')}
        for h in hexagrams:
            row = ichange[h['number']]
            h['classical'] = {field:decoder.decode(row[column]) for field,column in [('original','GUAORIGNINAL'),('translation','GUATRANS'),('analysis','GUAANALYSIS')]}
            h['lines'] = [{field:decoder.decode(row[prefix+suffix]) for field,suffix in [('original','ORIGNINAL'),('translation','TRANS'),('analysis','ANALYSIS')]} for prefix in line_prefixes]
            gdrow = gaodao[h['number']]
            gdtext = [gaodao_parts(decoder.decode(gdrow[field])) for field in gaodao_fields]
            h['gaodao'] = {'general':gdtext[0], 'lines':gdtext[1:]}
        yilin = []
        for r in db.execute('SELECT * FROM T_JSYL ORDER BY SN'):
            verses = [decoder.decode(r[f'C{n}']) for n in range(1,65)]
            self_text = decoder.decode(r['C0'])
            if self_text != verses[r['SN']-1]:
                raise ValueError('Yilin self-column does not match its diagonal')
            yilin.append({'number':r['SN'], 'verses':verses})
        if [r['number'] for r in yilin] != list(range(1,65)):
            raise ValueError('Invalid Yilin row numbering')
        treatises = [{'number':r['YZID'],'title':plain(r['YZTITLE']),'text':decoder.decode(r['YZCONTENT'])} for r in db.execute('SELECT * FROM T_YZSY ORDER BY YZID')]
    after = hashlib.sha256(path.read_bytes()).hexdigest()
    if before != after:
        raise ValueError('Source database changed during extraction')
    result['versions'][code] = {
        'label': label, 'sourceFile': filename, 'sha256': before,
        'fields': ['T_FPR','T_GUALIKE','T_ICHANGE','T_GD','T_JSYL','T_YZSY'],
        'hexagrams': hexagrams, 'trigrams': trigrams,
        'trigramNote': plain(note[0]) if note else '',
        'longTextStatus': 'decoded', 'decodedGaodaoSections':448,
        'yilin':yilin, 'treatises':treatises,
        'nativeSource':'lib/arm64-v8a/libqzy.so', 'nativeSha256':decoder.native_hash,
    }
    guaci = []
    gaodao_text = []
    yilin_text = []
    for h in hexagrams:
        title = f"第{h['number']}卦 {h['sourceTitle']}"
        guaci.extend([title,'卦辞原文：'+h['classical']['original'],'译文：'+h['classical']['translation'],'解说：'+h['classical']['analysis']])
        for i,line in enumerate(h['lines'],1):
            guaci.extend([f'第{i}爻',line['original'],'译文：'+line['translation'],'解说：'+line['analysis']])
        gaodao_text.extend([title,'总论',h['gaodao']['general']['text']])
        for i,section in enumerate(h['gaodao']['lines'],1):
            gaodao_text.extend([f'第{i}爻',section['text']])
    for row in yilin:
        yilin_text.extend([f"本卦：第{row['number']}卦", *[f"之卦第{i}卦：{verse}" for i,verse in enumerate(row['verses'],1)]])
    for stem,blocks in [('卦辞与爻辞译解',guaci),('高岛占断与占例',gaodao_text),('焦氏易林',yilin_text)]:
        (exports/f'{stem}_{label}.txt').write_text('\n\n'.join(blocks)+'\n',encoding='utf-8')
    markers = sum(len(s['cases']) for h in hexagrams for s in [h['gaodao']['general'],*h['gaodao']['lines']])
    print(json.dumps({'source': filename, 'hexagrams': len(hexagrams), 'trigrams': len(trigrams),
                      'gaodaoSectionsDecoded':448,'caseMarkers':markers,'yilinVerses':sum(len(r['verses']) for r in yilin),
                      'treatises':len(treatises),'sourceUnchanged':True}, ensure_ascii=False))

target = ROOT / 'db-references.json'
target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'Extracted readable reference data: {target.name} ({target.stat().st_size} bytes)')
print(f'Decoded fields: {decoder.decoded_fields}; UTF-8 checks and ciphertext roundtrips: {decoder.roundtrips}')
