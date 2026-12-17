Oddschecker Spreadsheet Exporter — 1.2.2

INSTALL / UPDATE
Extract the ZIP. In Chrome or Edge's extensions page, enable Developer mode
and choose Load unpacked, selecting the oddschecker-exporter folder. If already
installed, either replace the contents of the original unpacked folder and
click Reload on the extension card, or remove the old copy and load this one.
The extension now requests access to oddschecker.com (HTTPS) so it can read
other open fixture tabs. No other websites are requested. No external APIs.

SINGLE-MARKET EXPORT (GOLF, FOOTBALL OUTRIGHTS, HORSE RACING)
Open a single comparison market and click the extension, then Copy spreadsheet
data. Both the newer row-based layout and the legacy eventTable layout are
supported. The standard exporter works on football pages, too; the separate
football fixture exporter remains available. Multiple visible grids are rejected
to prevent mixing markets. The Player column and seven bookmaker headings are
unchanged across all single-market sports. Legacy SP and recognised unavailable
markers are exported as blanks, not prices; unexpected prices stop the export.

FOOTBALL
1. Open the desired fixture pages in separate tabs, The exporter scans Win Markets and Score Betting in the newer layout, or Popular Markets in the legacy layout.
2. Open the extension and click Football — open fixture exporter.
3. Review the detected fixtures and market checkboxes. Four common markets are
   selected automatically where present. Other detected markets are optional.
4. Click Collect selected markets. Leave the exporter tab open. It expands only
   the selected market headings and Compare All Odds controls, never odds or
   bookmaker links. It reads the existing tabs, does not open new fixture pages.
5. Review the preview and warnings. Copy formatted table or plain TSV, then paste.
   Format destination odds cells as text first to avoid spreadsheet date conversion.
   HTML clipboard formatting (including bold joint-best odds) is app-dependent.

Total goals: automatic selection compares average absolute implied-probability
 distance from 50% (evens) for both sides, across bookmakers quoting both sides.
 Only half-goal lines with both outcomes are considered. When enough lines have
 at least three paired bookmakers, sparsely priced lines are excluded. You can
 override the chosen goal line and update the preview after collection.

Missing prices are blank; failed markets are reported and omitted, not guessed.
Market grids must have matching counts of selection labels and odds rows.
Both sports retain slash fractions and omit /1. Football exports contiguous
market blocks with a repeated Match/bookmaker header and no fixture titles,
market titles or blank separator rows. The standard market order is match
betting, match result & BTTS, total goals, BTTS.

TEST STATUS
Tested with provided saved HTML in Chromium: 25 market discovery, Win Market,
Total Goals (2.5 chosen automatically), combined market, simulated asynchronous
accordion + compare expansion, and original golf extraction. Live expansion,
multi-tab browser behavior and formatted spreadsheet paste remain to be tested.
BTTS Yes/No extraction is implemented but no real expanded standalone BTTS
sample was provided. Additional markets use their original selection labels.
Only use automated collection where permitted by the website and your organisation.

1.1.2: Improved football tab detection and visible scan diagnostics. If no tabs are found, check extension Site access for oddschecker.com, refresh fixture tabs and rescan.

1.1.3: Supports both legacy football comparison grids and newer data-testid row-based grids, including the new accordion controls. Golf extractor unchanged.

1.1.4: Football overview pages are ignored rather than reported as failures.
Diagnostics are collapsed at the bottom. On fixture scans, the exporter attempts
to select a visible Popular Markets/Popular category control if standard markets
are missing. Unrecognised controls or absent markets are reported, never guessed.
Live new-layout category selection remains unverified.

1.1.5: New market-group radio navigation: scans Win Markets and Score Betting,
merges market IDs, restores initial category where possible, and switches back
to each selected market's category before reading. Additional markets from the
initial category are included. Does not automatically scan other categories.

1.2.0: Up to three fixture tabs are scanned/collected concurrently. Within each
tab, actions remain sequential. Market collection starts with the last scanned
category and groups remaining markets by category. Original fixture/market
output order is preserved. The page is left on its last used category rather
than restoring the initial one. Existing stability waits and odds validation
are unchanged. UI taglines/eyebrows removed. No new permissions.

1.2.1: Formatting-only update: shared abbreviated bookmaker headers; slash
fractions; parser-compatible football block order and repeated Match headers.
Existing formatted-copy best-price highlighting and plain TSV are retained.

1.2.2: The standard export is no longer blocked on football URLs. It reads
single-market grids for outrights and legacy eventTable tables for horse racing,
using data-bname and the current data-o values keyed by data-bk. Betfair remains
the sportsbook (FB), not exchange (BF). No changes to fixture extraction,
fixture formatting, or extension permissions.
Validation: compared all 56 prices from the supplied legacy horse-racing HTML
against the expected output, compared the supplied modern golf row against the
previous version, and tested simulated football outright/fixture popup routing
and missing/invalid prices. These were offline DOM-adapter tests, not live
Oddschecker or Chrome clipboard tests.
