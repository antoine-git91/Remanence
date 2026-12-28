exec(open(ICI+'/_base.py').read())
import json, struct, zlib
def png():
    def c(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',40,60,8,2,0,0,0))+c(b'IDAT',zlib.compress(b''.join(b'\0'+b'\x80\x40\x20'*40 for _ in range(60))))+c(b'IEND',b'')
open(SORTIE+'c.png','wb').write(png())
