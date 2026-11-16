"""Decode the supplied application's text using its statically traced data path.

The application is never loaded or executed. A DES key's first eight UTF-8 bytes
are read from this particular native library's Unicode constant, following the
call at 0x1c72bb8 -> 0x1c72874 and key copy at 0x1c716b4. Repeating the same DES
key three times gives equivalent TripleDES ECB, supported by cryptography.
"""
import base64
import hashlib
import re
import struct
from pathlib import Path
from cryptography.hazmat.primitives.ciphers import Cipher, modes
from cryptography.hazmat.decrepit.ciphers.algorithms import TripleDES

ROOT = Path(__file__).resolve().parent
NATIVE = ROOT / 'base/lib/arm64-v8a/libqzy.so'

class ContentDecoder:
    def __init__(self):
        native = NATIVE.read_bytes()
        offset = 0x24304BC
        length = struct.unpack_from('<i', native, offset - 4)[0]
        if not 8 <= length <= 256:
            raise ValueError('Unexpected native constant: decoder applies only to the supplied library version')
        key = native[offset:offset + length * 2].decode('utf-16le').encode('utf-8')[:8]
        self.algorithm = TripleDES(key * 3)
        self.native_hash = hashlib.sha256(native).hexdigest()
        self.decoded_fields = 0
        self.roundtrips = 0
        self.categories = {'cn': {}, 'tw': {}}
        names = ['乾','兑','离','震','巽','坎','艮','坤']
        aliases = {'兌':'兑','離':'离'}
        pattern = rb'(?:[A-Za-z0-9+/]\x00){100,}(?:=\x00){0,2}'
        for match in re.finditer(pattern, native):
            value = match.group().decode('utf-16le')
            try:
                text = base64.b64decode(value + '=' * (-len(value) % 4)).decode('utf-8')
            except (ValueError, UnicodeDecodeError):
                continue
            if len(text) < 100 or not text.startswith(tuple(n + '卦，' for n in names + ['兌','離'])):
                continue
            script = 'tw' if '萬物' in text[:20] else 'cn'
            name = aliases.get(text[0], text[0])
            if name not in names:
                continue
            number = names.index(name) + 1
            normalized = self.normalize(text)
            previous = self.categories[script].get(number)
            if previous and previous['text'] != normalized:
                raise ValueError('Conflicting embedded trigram category versions')
            self.categories[script][number] = {'text': normalized, 'nativeOffset': match.start()}
        if any(len(items) != 8 for items in self.categories.values()):
            raise ValueError('Expected eight native category texts per script')

    @staticmethod
    def normalize(text):
        return text.replace('\r\n','\n').replace('\r','\n').strip()

    def decode(self, value):
        if not isinstance(value, str) or not re.fullmatch('[A-Fa-f0-9]+', value) or len(value) % 16:
            raise ValueError('Unexpected encoded text format')
        encrypted = bytes.fromhex(value)
        worker = Cipher(self.algorithm, modes.ECB()).decryptor()
        padded = worker.update(encrypted) + worker.finalize()
        text = padded.rstrip(b'\0').decode('utf-8', errors='strict')
        if '\0' in text or not text.strip():
            raise ValueError('Invalid decoded text')
        encryptor = Cipher(self.algorithm, modes.ECB()).encryptor()
        if encryptor.update(padded) + encryptor.finalize() != encrypted:
            raise ValueError('Ciphertext roundtrip failed')
        self.decoded_fields += 1
        self.roundtrips += 1
        return self.normalize(text)

def gaodao_parts(text):
    parts = re.split(r'(?=【占例[^】]*】)', text)
    return {'text': text, 'judgment': parts[0].strip(), 'cases': [p.strip() for p in parts[1:] if p.strip()]}
