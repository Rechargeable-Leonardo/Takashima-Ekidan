"""Read-only SQLite inventory for the user-supplied Zhouyi databases."""
import json
import sqlite3
import re
import sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')

source = Path(__file__).resolve().parent / 'base/assets/internal'
paths = [source/'ZHOUYI4.db', source/'ZHOUYITW4.db']

for path in paths:
    print('\nDATABASE', path.name, 'HEADER', repr(path.read_bytes()[:16]))
    with sqlite3.connect(path.as_uri() + '?mode=ro', uri=True) as db:
        db.execute('PRAGMA query_only=ON')
        print('INTEGRITY', db.execute('PRAGMA quick_check').fetchone()[0])
        tables = db.execute("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()
        for name, ddl in tables:
            table = '"' + name.replace('"', '""') + '"'
            columns = db.execute(f'PRAGMA table_info({table})').fetchall()
            count = db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
            rows = db.execute(f'SELECT * FROM {table} LIMIT 1').fetchall()
            def preview(value):
                if isinstance(value, bytes):
                    return f'<bytes:{len(value)}>'
                if isinstance(value,str) and re.fullmatch('[0-9A-Fa-f]+',value or ' ') and len(value)>32:
                    return f'<hex:{len(value)} chars:{value[:24]}...>'
                return value[:150] if isinstance(value,str) else value
            samples = [dict((columns[i][1], preview(value)) for i,value in enumerate(row)) for row in rows]
            print(json.dumps({'table':name,'count':count,'columns':[c[1] for c in columns],'samples':samples},ensure_ascii=False))
