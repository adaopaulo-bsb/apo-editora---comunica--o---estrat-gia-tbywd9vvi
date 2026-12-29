"""Local-only, bounded manuscript extraction for native PocketBase. No network."""
import pathlib, re, resource, subprocess, sys, zipfile, xml.etree.ElementTree as ET
MAX_FILE=10*1024*1024
MAX_TEXT=5_000_000
MAX_PAGES=300
NS='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

def extract(path):
    if not path.is_file() or not 0 < path.stat().st_size <= MAX_FILE: raise ValueError('file size')
    ext=path.suffix.lower()
    if ext=='.txt': return path.read_text(encoding='utf-8-sig')
    if ext=='.docx':
        with zipfile.ZipFile(path) as z:
            entries=z.infolist()
            if len(entries)>2000 or sum(i.file_size for i in entries)>40*1024*1024 or any(i.flag_bits&1 for i in entries): raise ValueError('archive size or encryption')
            xml=z.read('word/document.xml')
        if b'<!DOCTYPE' in xml.upper() or b'<!ENTITY' in xml.upper(): raise ValueError('unsafe XML')
        tree=ET.fromstring(xml)
        body=tree.find(NS+'body')
        if body is None: raise ValueError('invalid DOCX')
        def visit(el,lines,current):
            if el.tag in (NS+'del',NS+'moveFrom',NS+'instrText'): return
            if el.tag==NS+'p':
                buf=[]
                for ch in el: visit(ch,lines,buf)
                lines.append(''.join(buf));return
            if el.tag==NS+'t': current.append(el.text or '');return
            if el.tag in (NS+'tab',NS+'br',NS+'cr'): current.append(' ');return
            for ch in el: visit(ch,lines,current)
        lines=[];visit(body,lines,[]);return '\n\n'.join(lines)
    if ext=='.pdf':
        meta=subprocess.run(['pdfinfo',str(path)],capture_output=True,check=True,timeout=12).stdout.decode('utf-8','replace')
        pages=re.search(r'^Pages:\s*(\d+)\s*$',meta,re.M)
        if not pages or not 0<int(pages.group(1))<=MAX_PAGES or re.search(r'^Encrypted:\s*yes',meta,re.M): raise ValueError('PDF page limit or encryption')
        result=subprocess.run(['pdftotext','-enc','UTF-8','-layout',str(path),'-'],capture_output=True,check=True,timeout=25).stdout.decode('utf-8')
        parts=result.split('\f');parts=parts[:-1] if parts[-1]=='' else parts
        if len(parts)!=int(pages.group(1)) or any(not re.search(r'[^\W_]',p,re.UNICODE) for p in parts): raise ValueError('PDF without selectable text on every page')
        return '\n\n'.join(parts)
    raise ValueError('unsupported format')

def main():
    # POSIX resource limits; all file paths must be inside native PB local storage.
    resource.setrlimit(resource.RLIMIT_AS,(512*1024*1024,512*1024*1024))
    resource.setrlimit(resource.RLIMIT_CPU,(35,40))
    root=pathlib.Path(sys.argv[1]).resolve(strict=True)
    segments=sys.argv[2:]
    if len(segments)!=3 or any(not re.fullmatch(r'[A-Za-z0-9_.-]+',s) or s in ('.','..') for s in segments): raise ValueError('invalid file key')
    path=root.joinpath(*segments).resolve(strict=True)
    if not path.is_relative_to(root): raise ValueError('file outside storage')
    text=extract(path)
    if not text.strip() or len(text)>MAX_TEXT: raise ValueError('empty or too much text')
    sys.stdout.write(text)
if __name__=='__main__':
    try: main()
    except Exception: print('document conversion refused',file=sys.stderr);sys.exit(2)
