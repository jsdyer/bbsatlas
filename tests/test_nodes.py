import json
from datetime import date
from pathlib import Path
import re
import tempfile
import unittest

from scripts.nodes import extract, location_index, read_record

ROOT=Path(__file__).resolve().parents[1]
CONFIG=json.loads((ROOT/'config/edition.json').read_text())
DATA=json.loads((ROOT/'web/data/nodes.json').read_text())


class NodeData(unittest.TestCase):
    def test_inclusion(self):
        accepted,_=location_index(CONFIG)
        header=b';A Test January 1, 1990\nZone,1,Example\n'
        row=b',9,Example,Vancouver_BC,Example,1-604-555-0101,9600,CM,IBN:24554\n'
        raw=header+row+b''.join(tag+row for tag in [b'Hub',b'Pvt',b'Down',b'Hold',b'Host',b'Region'])
        counts,zones=extract(raw,date(1990,1,1),accepted)
        self.assertEqual(zones,{'1'})
        for key in ['world','zone1','numeric','binkp','both','area604','cityvancouverbc']:
            self.assertEqual(counts[key],1,key)
        changed=row.replace(b'Vancouver_BC',b'Not_A_Place').replace(b'1-604-555-0101',b'-Unpublished-')
        counts,_=extract(header+changed,date(1990,1,1),accepted)
        self.assertEqual(counts['numeric'],0)
        self.assertEqual(counts['binkp'],1)
        self.assertFalse(any(k.startswith('city') for k in counts))

    def test_bad_files(self):
        with self.assertRaises(ValueError):
            extract(b';A Test January 1, 1991\n',date(1990,1,1),{})
        with tempfile.TemporaryDirectory()as folder:
            path=Path(folder)/'1995-nodelist.363'
            path.write_bytes(b'unexpected')
            with self.assertRaises(ValueError):
                read_record({'path':'1995/nodelist.363','sha256':'0'*64},Path(folder))

    def test_counts_and_no_contacts(self):
        dates=DATA['dates']
        self.assertEqual([r['path'] for r in CONFIG['records']],DATA['records'])
        self.assertEqual(len(dates),len(DATA['records']))
        self.assertEqual([int(d[:4]) for d in dates],list(range(1986,1986+len(dates))))
        self.assertNotRegex(json.dumps(DATA),r'@|\b1-\d{3}-\d{3}-\d{4}\b')
        series={s['id']:s['values'] for s in DATA['series']}
        self.assertEqual(len(series),len(DATA['series']))
        for s in DATA['series']:
            self.assertRegex(s['id'],r'^[a-z0-9]+$')
            self.assertEqual(len(s['values']),len(dates))
        for i,d in enumerate(dates):
            self.assertEqual(date.fromisoformat(d).strftime('%j'),DATA['records'][i][-3:])
            if i:
                self.assertEqual(sum(v[i] or 0 for k,v in series.items() if k.startswith('zone')),series['world'][i])
            self.assertEqual(sum(v[i] for k,v in series.items() if k.startswith('area')),series['codes'][i])
        self.assertEqual(series['world'][dates.index('1995-12-29')],35121)
