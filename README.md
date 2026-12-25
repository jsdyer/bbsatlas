# BBS Atlas

[Explore the directories](https://coolcode.ca/bbsatlas/) · [Aggregate data](web/data/nodes.json) · [Edition manifest](config/edition.json)

<!-- coolcode:guide -->
Open Area code rankings and pick 1997. Canadian prefixes held all six top spots in the Boxing Day directory. Follow 613 back one year to see how it took first place even as its listing count fell from 222 to 141.
<!-- /coolcode:guide -->

## What you can explore

- [Coast to coast](https://coolcode.ca/bbsatlas/#a=area604&b=area902&from=1995&to=1999) compares the phone prefixes. Choose **Each peak = 100%** to compare differently sized groups. Each line uses its own maximum across all sampled years. The comparison cards always show actual counts and the change from the first selected file.
- [The BC split](https://coolcode.ca/bbsatlas/#a=area604&b=area250&from=1995&to=1997) follows 250 as it split from 604. Between the 1995 and 1996 files, 604 dropped from 524 to 232 listings and 250 rose from zero to 122. These are repeated snapshots. There is no identity matching between files.
- [Vancouver and Halifax](https://coolcode.ca/bbsatlas/#a=cityvancouverbc&b=cityhalifaxns&from=1995&to=1999) uses city and province labels. Explore other locations in the directory. The ranking uses absolute counts or absolute differences, according to the sort selection. Changes with an unknown endpoint appear last.
- [From phone to IP](https://coolcode.ca/bbsatlas/#a=numeric&b=binkp&from=1999&to=2026) compares two fields that sometimes overlap. The December 2016 file was the first sampled here with more IBN flags (813) than phone-shaped numbers (710). Of the 1,436 ordinary rows, 182 had both clues. These fields alone cannot establish whether a system was accessible over a given transport.

Select either date at the top to adjust the shaded interval. Click a point or use the slider with the arrow keys to inspect a file. **Set start** and **Set end** apply the cursor to the comparison. Save the two full series as CSV or open **Link to comparison** to put those series, endpoints and scale in the address bar. The comparison link omits local searches. A table below the chart gives the same observations, including the exact dates and archive links.

## Follow an area code

In the [December 26, 1997 ranking](https://coolcode.ca/bbsatlas/#board=1997&code=613), six Canadian codes led the +1 listings. Together 613, 604, 905, 250, 416 and 403 accounted for 688 of 6,166 matches. The next two codes, 519 and 717, tied with 85 each. The Canadian lead ends before that tie. The [1999 ranking](https://coolcode.ca/bbsatlas/#board=1999&code=604) shows a much closer race. Just one listing separated each of the three leaders.

Select a row or choose **Follow a prefix** to track any of the 258 codes across 41 snapshots. Move the year slider with the arrow keys. **Peak** opens the first file with the most matches for that code. **Best** opens the first year it reached its highest rank. Select **Compare** to plot the code against the leader, or against the runner-up if it leads. The shaded interval ends at the selected year except in the first snapshot, where it extends to the next year.

**Link to this ranking** saves the date and code in the URL. **Save ranking CSV** includes every prefix with at least one match in the selected directory, its rank and count, the CA marker, the total count of +1 matches and the exact source file. Equal counts share a rank. Two codes in seventh place put the next code in ninth. A prefix with zero matches remains available in the selector but has no rank that year.

## Source and coverage

[NodelistDB](https://nodelist.fidonet.cc/nodelists) archives historical FidoNet directories. This edition uses one available file per year from October 3, 1986 to December 24, 2026. The initial selection used the latest available directory date in each year at capture on December 24, 2026. Exact editions are pinned in the manifest. The [1984](https://nodelist.fidonet.cc/nodelists/fidonet/1984) and [1985](https://nodelist.fidonet.cc/nodelists/fidonet/1985) listings predate the consistent comma-separated layout used here.

The 41 files contain 324,854 ordinary row observations in total. Their highest sampled count was 35,121 in December 1995. Repeated systems can contribute in many years. A bulletin board could run multiple nodes. Some systems exchanged mail without a public bulletin board. Listings, reachability, users and unique boards are different measures.

[The nodelist format in RFC 2194](https://www.rfc-editor.org/rfc/rfc2194.html#section-9.2.1) describes the columns. These are the counting rules.

- Only an empty keyword field followed by a numeric node ID counts. Administrative records, hubs, private, hold and down entries are excluded. Zone headers set the administrative zone for following rows. Missing zone headers give null counts. The 1986 file has no zone headers.
- The prefix view accepts the shape `1-AAA-XXX-XXXX` with an initial area digit from 2 through 9. This produces 258 observed prefixes. It does not establish valid assignments or geographic boundaries. See the [Canadian Numbering Administrator’s area code history](https://cnac.ca/npa_codes/NPA_History.pdf) for the October 1996 BC split. **CA** marks reviewed Canadian prefixes. It cannot establish an individual system’s location or the validity of the number. Unmarked codes can include placeholders and non-geographic services.
- The city view counts reviewed pairs of city name and province or state after folding case, punctuation, separators and accents. Configured aliases are allowed. Of the reviewed pairs, 216 occur in at least one file. A city can be missed because of abbreviations, character encoding, omitted region labels or a different location convention. Nearby municipalities count separately. These observations do not estimate metropolitan coverage.
- The phone clue recognizes at least three groups of digits separated by hyphens. A placeholder can pass this check. The Internet clue tests for IBN or IBN followed by a colon in a flags column, as described in the [FidoNet flag specification](https://ved.bz/_fido/fts-5001.html). This is one protocol indicator. Neither clue captures all ways to connect. The 300–2,400 and 9,600 series use the listed rate field, which can contain conventional or placeholder values.
- A zero means that the file had no ordinary row matching that selector. Missing observations are marked with a dash and left empty in CSV. Percent changes are omitted if the initial count was zero or an endpoint was missing. A peak label gives the first year in a tie.

## Privacy

Search, comparisons, CSV generation and filters run in the browser. The aggregate JSON contains counts, approved place labels, dates, source paths and series IDs. It includes no individual phone numbers, system names, operator details or addresses. The archive websites may contain historical contact information. No raw directories are shipped. The standard CoolCode visit measurement and navigation apply on the deployed site.

## Expand or customize

1. Edit `web/data/settings.json` to change the worked examples or page size. Each example holds the label, two series IDs, first and second years and explanatory text. The first is the default. Use the IDs in the aggregate JSON and choose two available years in ascending order. For area code rankings, each entry in `board.presets` holds a label, year, three-digit code as a string and a note about that year. Set `board.rows` to the initial list length. Review `board.canada` against the Canadian Numbering Administrator’s history when adding sources. List only observed Canadian prefixes as three-digit strings.
2. Edit `config/edition.json` to add reviewed city and region pairs, aliases or a new annual source. For a new year, use the [download list](https://nodelist.fidonet.cc/download/urls.txt) to select the file, check its date and compute the SHA-256 of the unmodified bytes. Append its year, filename and digest to the records array. Preserve previous entries. New editions must add a consecutive year. For an older file with a different layout, review its format and build a tested parser before adding it to a separate edition.
3. Use Python 3.11 or later, curl and Node. Keep the raw cache private and outside this checkout. The importer retrieves only missing files, checks digests, validates directory dates and reconciles zone counts before replacing the aggregate. If a file changed, investigate the archived version before altering an existing digest. Do not commit the cache.

```sh
cache=$(mktemp -d)
python3 scripts/nodes.py "$cache"
python3 scripts/nodes.py "$cache" --check
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

4. Review the counts, source dates, overlap totals and CSV. Update any changed examples, guide text and coverage notes. Check the site at phone and desktop widths. Publish only the reviewed changes to source, documentation, settings, aggregate data and tests. Push to main after tests, follow the Pages build, and verify the live data and deep links.
5. The default build is offline. This historical edition has no scheduled collection. Follow the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) to synchronize the manifest, README note, gallery, search, topic links, dataset, operations and live registry when coverage changes.
