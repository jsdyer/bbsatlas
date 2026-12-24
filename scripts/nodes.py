"""Rebuild the aggregate explorer. Never emit raw directory lines or contact fields."""
from collections import Counter
from datetime import date, timedelta
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://nodelist.fidonet.cc/download/nodelist/fidonet/"
GLOBAL = {
    'world': 'Worldwide',
    'numeric': 'Number in phone field',
    'binkp': 'BinkP flag (IBN)',
    'both': 'Number and BinkP',
    'low': '300–2,400 rate field',
    'mid': '9,600 rate field',
    'codes': 'All +1 prefixes',
}
CODE = re.compile(r'1-([2-9][0-9]{2})-[0-9]{3}-[0-9]{4}')
NUMBER = re.compile(r'[0-9]+(?:-[0-9]+){2,}')
RECORD = re.compile(r'(\d{4})/((?i:nodelist)\.(\d{3}))')
ZONE = {'1': 'Zone 1', '2': 'Zone 2', '3': 'Zone 3', '4': 'Zone 4', '5': 'Zone 5', '6': 'Zone 6'}


def normalized(text):
    plain = unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode().lower()
    return re.sub('[^a-z0-9]','',plain)


def location_index(cfg):
    # Only reviewed city and province/state pairs can supply a public place name.
    accepted, names = {}, {}
    for region, places in cfg['locations'].items():
        for city in places:
            title = f'{city}, {region}'
            key = 'city'+normalized(title)
            names[key] = title
            aliases = [city+suffix for suffix in [region,*cfg['province_spellings'].get(region,[])]]
            aliases += cfg['aliases'].get(title,[])
            for value in aliases:
                if accepted.setdefault(normalized(value),key)!=key:
                    raise ValueError('Duplicate place alias')
    return accepted,names


def extract(raw, stamp, accepted):
    lines = raw.decode('cp437').replace('\x1a','').splitlines()
    expected = stamp.strftime('%B')+' '+str(stamp.day)+', '+str(stamp.year)
    if not lines or not lines[0].startswith(';A ') or expected not in lines[0].replace(' 0',' '):
        raise ValueError('Edition header did not match date')
    totals, zones, zone = Counter(), set(), None
    for line in lines:
        if not line or line.startswith(';'):
            continue
        fields = line.split(',')
        tag = fields[0].lower()
        if tag=='zone':
            zone=fields[1]
            if zone not in ZONE or zone in zones:
                raise ValueError('Unexpected zone')
            zones.add(zone)
        if tag:
            continue
        if len(fields)<7 or not fields[1].isdigit():
            raise ValueError('Unexpected ordinary entry format')
        totals['world']+=1
        if zone:
            totals['zone'+zone]+=1
        place=accepted.get(normalized(fields[3]))
        if place:
            totals[place]+=1
        numeric=bool(NUMBER.fullmatch(fields[5]))
        binkp=any(flag.partition(':')[0].upper()=='IBN' for flag in fields[7:])
        totals['numeric']+=numeric
        totals['binkp']+=binkp
        totals['both']+=numeric and binkp
        if (prefix:=CODE.fullmatch(fields[5])):
            totals['area'+prefix[1]]+=1
            totals['codes']+=1
        if fields[6].isdigit() and 300<=int(fields[6])<=2400:
            totals['low']+=1
        if fields[6]=='9600':
            totals['mid']+=1
    if not totals['world'] or (zones and sum(totals['zone'+z] for z in zones)!=totals['world']):
        raise ValueError('Empty or incomplete zone data')
    return totals,zones


def read_record(record,cache):
    path=record['path']
    match=RECORD.fullmatch(path)
    if not match:
        raise ValueError('Expected year and nodelist day')
    stamp=date(int(match[1]),1,1)+timedelta(days=int(match[3])-1)
    if stamp.year!=int(match[1]):
        raise ValueError('Invalid day of year')
    file=cache/path.replace('/','-')
    if file.exists():
        raw=file.read_bytes()
    else:
        raw=subprocess.check_output(['curl','--max-time','75','-fsSL',BASE+path])
        time.sleep(1)
    if hashlib.sha256(raw).hexdigest()!=record['sha256']:
        raise ValueError(f'Unexpected bytes in {path}. Review the source before changing the manifest.')
    if not file.exists():
        file.write_bytes(raw)
    return stamp,raw


def aggregate(cfg,cache):
    accepted,names=location_index(cfg)
    snapshots=[]
    for record in cfg['records']:
        stamp,raw=read_record(record,cache)
        if snapshots and stamp.year != snapshots[-1][0].year+1:
            raise ValueError('Keep one file per consecutive year')
        totals,zones=extract(raw,stamp,accepted)
        snapshots.append((stamp,record['path'],totals,zones))
    if len(snapshots)<2:
        raise ValueError('Need at least two snapshots')
    rows=[]
    def append(key,title,kind):
        counts=[None if kind=='zone' and key[4:] not in zones else values[key]
                for _,_,values,zones in snapshots]
        if kind!='city' or any(counts):
            rows.append(dict(id=key,label=title,group=kind,values=counts))
    for key,title in GLOBAL.items():
        append(key,title,'network')
    for key,title in ZONE.items():
        append('zone'+key,title,'zone')
    for key,title in sorted(names.items(),key=lambda p:normalized(p[1])):
        append(key,title,'city')
    for key in sorted({k for _,_,totals,_ in snapshots for k in totals if k.startswith('area')}):
        append(key,'Area code '+key[4:],'area')
    return dict(source=BASE,dates=[d.isoformat() for d,*_ in snapshots],
                records=[path for _,path,*_ in snapshots],series=rows)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    if args.cache.resolve().is_relative_to(ROOT):
        raise ValueError('Use a private temporary directory outside the checkout')
    args.cache.mkdir(mode=0o700,parents=True,exist_ok=True)
    cfg=json.loads((ROOT/'config/edition.json').read_text())
    target=ROOT/'web/data/nodes.json'
    data=aggregate(cfg,args.cache)
    output=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    if args.check:
        if target.read_text()!=output:
            raise ValueError('The saved data differ from the source')
    else:
        if target.exists():
            prior=json.loads(target.read_text())['records']
            if data['records'][:len(prior)]!=prior:
                raise ValueError('Do not replace an earlier annual observation')
        temporary=target.with_suffix('.tmp')
        temporary.write_text(output)
        temporary.replace(target)
    print(len(data['dates']),'annual lists,',len(data['series']),'series')


if __name__=='__main__':
    main()
