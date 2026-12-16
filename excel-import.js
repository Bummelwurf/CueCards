/* =========================================================
   PokéTask · Pocket Orga — Browser-nativer Excel (.xlsx) & CSV Importer
   100 % file://-kompatibel (nutzt natives DecompressionStream + DOMParser)
   ========================================================= */

(function (global) {
  'use strict';

  function decodeUtf8(bytes) {
    return new TextDecoder('utf-8').decode(bytes);
  }

  function findEocdOffset(bytes) {
    var minOff = Math.max(0, bytes.length - 65558);
    for (var i = bytes.length - 22; i >= minOff; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        return i;
      }
    }
    return -1;
  }

  function inflateRaw(compBytes) {
    if (typeof DecompressionStream !== 'function') {
      return Promise.reject(new Error('Dieser Browser unterstützt kein DecompressionStream für .xlsx-Dateien. Bitte als .csv speichern.'));
    }
    var ds = new DecompressionStream('deflate-raw');
    var writer = ds.writable.getWriter();
    writer.write(compBytes);
    writer.close();
    return new Response(ds.readable).arrayBuffer().then(function (buf) {
      return new Uint8Array(buf);
    });
  }

  function unzipXlsx(arrayBuffer) {
    var bytes = new Uint8Array(arrayBuffer);
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eocd = findEocdOffset(bytes);
    if (eocd < 0) {
      return Promise.reject(new Error('Keine gültige .xlsx-Datei (ZIP-Verzeichnis fehlt).'));
    }

    var totalEntries = view.getUint16(eocd + 10, true);
    var cdOffset = view.getUint32(eocd + 16, true);
    var ptr = cdOffset;
    var entries = {};
    var tasks = [];

    for (var idx = 0; idx < totalEntries && ptr + 46 <= bytes.length; idx++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      var method = view.getUint16(ptr + 10, true);
      var compSize = view.getUint32(ptr + 20, true);
      var nameLen = view.getUint16(ptr + 28, true);
      var extraLen = view.getUint16(ptr + 30, true);
      var commentLen = view.getUint16(ptr + 32, true);
      var localOff = view.getUint32(ptr + 42, true);

      var entryName = decodeUtf8(bytes.subarray(ptr + 46, ptr + 46 + nameLen)).replace(/^\/+/, '');
      ptr += 46 + nameLen + extraLen + commentLen;

      if (!/\.xml$|\.rels$/i.test(entryName)) continue;
      if (localOff + 30 > bytes.length || view.getUint32(localOff, true) !== 0x04034b50) continue;

      var lfNameLen = view.getUint16(localOff + 26, true);
      var lfExtraLen = view.getUint16(localOff + 28, true);
      var dataStart = localOff + 30 + lfNameLen + lfExtraLen;
      var dataEnd = Math.min(bytes.length, dataStart + compSize);
      var slice = bytes.subarray(dataStart, dataEnd);

      (function (name, rawSlice, compMethod) {
        if (compMethod === 0) {
          entries[name.toLowerCase()] = decodeUtf8(rawSlice);
        } else if (compMethod === 8) {
          tasks.push(
            inflateRaw(rawSlice).then(function (plain) {
              entries[name.toLowerCase()] = decodeUtf8(plain);
            })
          );
        }
      })(entryName, slice, method);
    }

    return Promise.all(tasks).then(function () {
      return entries;
    });
  }

  function parseXml(xmlText) {
    return new DOMParser().parseFromString(xmlText, 'application/xml');
  }

  function colRefToIndex(ref) {
    if (!ref) return -1;
    var m = /^([A-Za-z]+)/.exec(ref);
    if (!m) return -1;
    var letters = m[1].toUpperCase();
    var col = 0;
    for (var i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
  }

  function parseSharedStrings(xmlText) {
    if (!xmlText) return [];
    var doc = parseXml(xmlText);
    var siNodes = doc.getElementsByTagName('si');
    var list = [];
    for (var i = 0; i < siNodes.length; i++) {
      var si = siNodes[i];
      var tNodes = si.getElementsByTagName('t');
      var parts = [];
      for (var j = 0; j < tNodes.length; j++) {
        var parent = tNodes[j].parentNode;
        if (parent && parent.localName === 'rPh') continue;
        parts.push(tNodes[j].textContent || '');
      }
      list.push(parts.join(''));
    }
    return list;
  }

  function resolveFirstSheet(entries) {
    var fallbackName = 'Tabelle1';
    var workbookXml = entries['xl/workbook.xml'];
    var relsXml = entries['xl/_rels/workbook.xml.rels'];

    if (workbookXml && relsXml) {
      var wbDoc = parseXml(workbookXml);
      var relDoc = parseXml(relsXml);
      var sheetEl = wbDoc.getElementsByTagName('sheet')[0];
      if (sheetEl) {
        var nameAttr = sheetEl.getAttribute('name');
        if (nameAttr) fallbackName = nameAttr;
        var rId = sheetEl.getAttribute('r:id') || sheetEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        if (rId) {
          var rels = relDoc.getElementsByTagName('Relationship');
          for (var i = 0; i < rels.length; i++) {
            if (rels[i].getAttribute('Id') === rId) {
              var target = (rels[i].getAttribute('Target') || '').replace(/^\/+/, '');
              var fullPath = /^xl\//i.test(target) ? target.toLowerCase() : ('xl/' + target).toLowerCase();
              if (entries[fullPath]) {
                return { sheetName: fallbackName, xmlText: entries[fullPath] };
              }
            }
          }
        }
      }
    }

    var sheetKeys = Object.keys(entries).filter(function (k) {
      return /^xl\/worksheets\/sheet\d+\.xml$/i.test(k);
    }).sort();
    if (!sheetKeys.length) return null;
    return { sheetName: fallbackName, xmlText: entries[sheetKeys[0]] };
  }

  function parseWorksheetRows(xmlText, sharedStrings) {
    var doc = parseXml(xmlText);
    var rowEls = doc.getElementsByTagName('row');
    var rows = [];

    for (var r = 0; r < rowEls.length; r++) {
      var rowEl = rowEls[r];
      var rAttr = parseInt(rowEl.getAttribute('r'), 10);
      var rowIdx = !isNaN(rAttr) && rAttr > 0 ? rAttr - 1 : rows.length;
      while (rows.length <= rowIdx) rows.push([]);

      var cEls = rowEl.getElementsByTagName('c');
      for (var c = 0; c < cEls.length; c++) {
        var cEl = cEls[c];
        var ref = cEl.getAttribute('r');
        var colIdx = colRefToIndex(ref);
        if (colIdx < 0) colIdx = rows[rowIdx].length;
        while (rows[rowIdx].length <= colIdx) rows[rowIdx].push('');

        var type = cEl.getAttribute('t') || '';
        var fEl = cEl.getElementsByTagName('f')[0];
        var vEl = cEl.getElementsByTagName('v')[0];
        var val = '';

        if (type === 's') {
          var sIdx = vEl ? parseInt(vEl.textContent, 10) : -1;
          val = (sIdx >= 0 && sIdx < sharedStrings.length) ? sharedStrings[sIdx] : '';
        } else if (type === 'inlineStr') {
          var isEl = cEl.getElementsByTagName('is')[0];
          if (isEl) {
            var ts = isEl.getElementsByTagName('t');
            var parts = [];
            for (var ti = 0; ti < ts.length; ti++) parts.push(ts[ti].textContent || '');
            val = parts.join('');
          }
        } else if (type === 'b') {
          val = (vEl && vEl.textContent === '1') ? 'X' : '';
        } else if (vEl) {
          val = vEl.textContent || '';
        }

        rows[rowIdx][colIdx] = {
          raw: val,
          type: type,
          formula: fEl ? (fEl.textContent || '') : ''
        };
      }
    }

    return rows.map(function (row) {
      return row.map(function (cell) {
        if (!cell) return { raw: '', type: '', formula: '' };
        if (typeof cell === 'string') return { raw: cell, type: 'str', formula: '' };
        return cell;
      });
    });
  }

  function parseCsvRows(text) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var firstLine = clean.split(/\r?\n/)[0] || '';
    var semiCount = (firstLine.match(/;/g) || []).length;
    var tabCount = (firstLine.match(/\t/g) || []).length;
    var commaCount = (firstLine.match(/,/g) || []).length;
    var delim = tabCount > semiCount && tabCount > commaCount ? '\t' : (semiCount >= commaCount ? ';' : ',');

    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      var next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push({ raw: field, type: 'str', formula: '' });
        field = '';
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && next === '\n') i++;
        row.push({ raw: field, type: 'str', formula: '' });
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push({ raw: field, type: 'str', formula: '' });
      rows.push(row);
    }
    return rows;
  }

  function cellText(cell) {
    if (!cell) return '';
    return String(cell.raw || '').trim();
  }

  function normHeader(str) {
    return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function isTruthyMark(val) {
    var v = normHeader(val);
    return v === 'x' || v === '✓' || v === 'ja' || v === 'yes' || v === 'true' || v === '1';
  }

  function parseDateValue(cell) {
    var raw = cellText(cell);
    if (!raw) return null;

    // Excel 1900 serial date (e.g. 46188 -> 2026-06-15)
    if (/^\d+(\.\d+)?$/.test(raw)) {
      var num = parseFloat(raw);
      if (num >= 25000 && num <= 75000) {
        var utcMs = Date.UTC(1899, 11, 30) + Math.floor(num) * 86400000;
        var d = new Date(utcMs);
        var y = d.getUTCFullYear();
        var m = d.getUTCMonth() + 1;
        var day = d.getUTCDate();
        var iso = y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
        var localTs = new Date(y, m - 1, day, 10, 0, 0).getTime();
        return { iso: iso, display: (day < 10 ? '0' : '') + day + '.' + (m < 10 ? '0' : '') + m + '.' + y, timestamp: localTs };
      }
    }

    var isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(raw);
    if (isoMatch) {
      var iy = parseInt(isoMatch[1], 10);
      var im = parseInt(isoMatch[2], 10);
      var id = parseInt(isoMatch[3], 10);
      return buildDateResult(iy, im, id);
    }

    var deMatch = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(raw);
    if (deMatch) {
      var dd = parseInt(deMatch[1], 10);
      var dm = parseInt(deMatch[2], 10);
      var dy = parseInt(deMatch[3], 10);
      if (dy < 100) dy += 2000;
      return buildDateResult(dy, dm, dd);
    }

    var slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(raw);
    if (slashMatch) {
      var p1 = parseInt(slashMatch[1], 10);
      var p2 = parseInt(slashMatch[2], 10);
      var sy = parseInt(slashMatch[3], 10);
      if (sy < 100) sy += 2000;
      var sm = p1 > 12 ? p2 : p1;
      var sd = p1 > 12 ? p1 : p2;
      return buildDateResult(sy, sm, sd);
    }

    return null;
  }

  function buildDateResult(y, m, d) {
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var iso = y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
    var display = (d < 10 ? '0' : '') + d + '.' + (m < 10 ? '0' : '') + m + '.' + y;
    var ts = new Date(y, m - 1, d, 10, 0, 0).getTime();
    return { iso: iso, display: display, timestamp: ts };
  }

  function guessElement(title, path) {
    var hay = (String(title || '') + ' ' + String(path || '')).toLowerCase();
    if (/\bweb\b|webapp|website|html|css|button|kachel|rahmen|shop|online|newsletter/.test(hay)) {
      return 'web';
    }
    if (/visitenkart|flyer|brosch|print|anschnitt|notizblock|preisliste|geschäftsbrief|geschaeftsbrief|bestellformular|zertifikat|druck|folien|werbematerial/.test(hay)) {
      return 'print';
    }
    if (/design|redesign|style guide|präsentation|praesentation|layout|logo|grafik|entwurf|dm /.test(hay)) {
      return 'grafik';
    }
    if (/urlaubsantr|ablage|feedback|meeting|orga|inventar|check/.test(hay)) {
      return 'orga';
    }
    return 'grafik';
  }

  function parseCategory(raw, title, path) {
    var v = normHeader(raw);
    if (v.indexOf('web') !== -1) return 'web';
    if (v.indexOf('print') !== -1 || v.indexOf('druck') !== -1) return 'print';
    if (v.indexOf('grafik') !== -1 || v.indexOf('design') !== -1) return 'grafik';
    if (v.indexOf('orga') !== -1) return 'orga';
    return guessElement(title, path);
  }

  function stripMdInline(str) {
    return String(str || '')
      .replace(/\[([^\]]+)\]\([^\x29]+\)/g, '$1')
      .replace(/[*_`#>]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function trimTrailingFillers(words) {
    var fillers = /^(bei|von|vom|für|mit|in|im|an|am|auf|aus|der|die|das|den|dem|des|ein|eine|einer|einem|einen|und|oder|zu|zum|zur|als|über|nach)$/i;
    var out = words.slice();
    while (out.length > 1 && fillers.test(out[out.length - 1])) {
      out.pop();
    }
    return out;
  }

  function makeSubtaskItem(text, extraDesc) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return null;
    if (clean.length <= 48) {
      return { title: clean, desc: extraDesc ? String(extraDesc).slice(0, 72) : '', power: 30, done: false };
    }
    var cut = clean.slice(0, 48);
    var sp = cut.lastIndexOf(' ');
    var head = sp > 18 ? cut.slice(0, sp).trim() : cut.trim();
    var rest = clean.slice(head.length).trim();
    var descStr = extraDesc ? (rest ? rest + ' · ' + extraDesc : extraDesc) : rest;
    return {
      title: head,
      desc: String(descStr || '').slice(0, 72),
      power: 30,
      done: false
    };
  }

  function smartSplitTitleAndSubtasks(rawTitle, rawDesc, existingMoves) {
    var full = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    var baseMoves = Array.isArray(existingMoves) ? existingMoves.slice(0, 3) : [];
    var extra = [];
    var shortTitle = full;

    if (!full) {
      return { title: '', moves: baseMoves };
    }

    // 1. Explizite Trennzeichen im Titel (z. B. "Thema: Detail", "A - Detail", "A | B")
    var sepMatch = /^(.+?)(?:(?<!\d):\s+|\s+[–—|]\s+|\s+-\s+)(.+)$/.exec(full);
    if (sepMatch && sepMatch[1].trim().length >= 4 && sepMatch[2].trim().length >= 3) {
      shortTitle = sepMatch[1].trim();
      var tailParts = sepMatch[2].trim().split(/\s+[+&]\s+/);
      for (var tp = 0; tp < tailParts.length; tp++) {
        if (tailParts[tp].trim()) extra.push(tailParts[tp].trim());
      }
    }

    // 2. Falls Titel immer noch länger als 28 Zeichen: sauber am Wortende kürzen + Rest als Unterpunkt
    if (shortTitle.length > 28) {
      var words = shortTitle.split(/\s+/);
      var kept = [];
      var len = 0;
      for (var wi = 0; wi < words.length; wi++) {
        var nextLen = len + (kept.length ? 1 : 0) + words[wi].length;
        if (nextLen <= 28) {
          kept.push(words[wi]);
          len = nextLen;
        } else {
          break;
        }
      }
      if (!kept.length) {
        shortTitle = words[0].slice(0, 27) + '…';
      } else {
        var trimmed = trimTrailingFillers(kept);
        var restWords = words.slice(trimmed.length);
        shortTitle = trimmed.join(' ').replace(/[,;:]+$/, '').trim();
        var restText = restWords.join(' ').replace(/^[,;:\-–]+\s*/, '').trim();
        if (restText) extra.unshift(restText);
      }
    }

    // 3. Falls noch Platz (< 3 Unterpunkte): Listenpunkte aus der Beschreibung ergänzen
    if (rawDesc && baseMoves.length + extra.length < 3) {
      var lines = String(rawDesc).split(/\r?\n/);
      for (var li = 0; li < lines.length && baseMoves.length + extra.length < 3; li++) {
        var bm = /^\s*(?:[-*•]+|\d+[.\x29])\s+(.+)$/.exec(lines[li]);
        if (bm && bm[1]) {
          var cleanBullet = stripMdInline(bm[1]);
          if (cleanBullet && cleanBullet.length >= 3) {
            extra.push(cleanBullet);
          }
        }
      }
    }

    var merged = baseMoves.slice();
    for (var ei = 0; ei < extra.length && merged.length < 3; ei++) {
      var sub = makeSubtaskItem(extra[ei], '');
      if (sub) merged.push(sub);
    }

    if (!shortTitle) shortTitle = full.slice(0, 28);
    return {
      title: shortTitle.slice(0, 64),
      moves: merged
    };
  }

  function parseRowsToItems(rows) {
    if (!rows || !rows.length) return [];

    // Locate primary header row
    var headerIdx = -1;
    for (var i = 0; i < Math.min(rows.length, 6); i++) {
      var joined = rows[i].map(cellText).map(normHeader).join(' ');
      if (/\b(thema|titel|aufgabe|task|datum|deadline|pfad|ordner|status)\b/.test(joined)) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx < 0) {
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].some(function (c) { return cellText(c).length > 0; })) {
          headerIdx = j;
          break;
        }
      }
    }
    if (headerIdx < 0) return [];

    var hdrRow = rows[headerIdx] || [];
    var subRow = rows[headerIdx + 1] || [];
    var subJoined = subRow.map(cellText).map(normHeader).join(' ');
    var hasSubHeader = /\b(in arbeit|fertig|abgelegt|offen|erledigt)\b/.test(subJoined);

    var cols = {
      title: -1,
      date: -1,
      path: -1,
      status: -1,
      inProgress: -1,
      done: -1,
      archived: -1,
      category: -1,
      effort: -1,
      deck: -1,
      sub1: -1,
      sub2: -1,
      sub3: -1
    };

    var maxCols = Math.max(hdrRow.length, hasSubHeader ? subRow.length : 0);
    for (var c = 0; c < maxCols; c++) {
      var h = normHeader(cellText(hdrRow[c]));
      var s = hasSubHeader ? normHeader(cellText(subRow[c])) : '';

      if (s === 'in arbeit' || h === 'in arbeit') { cols.inProgress = c; continue; }
      if (s === 'fertig' || h === 'fertig') { cols.done = c; continue; }
      if (s === 'abgelegt' || h === 'abgelegt') { cols.archived = c; continue; }

      if (/^(thema|titel|aufgabe|task|name)$/.test(h)) cols.title = c;
      else if (/^(datum|deadline|fällig|faellig|due|date)$/.test(h)) cols.date = c;
      else if (/^(pfad|ordner|folder|link|url|dateipfad)$/.test(h)) cols.path = c;
      else if (/^(status)$/.test(h)) cols.status = c;
      else if (/^(kategorie|typ|element|bereich)$/.test(h)) cols.category = c;
      else if (/^(aufwand|prio|stufe|rarity)$/.test(h)) cols.effort = c;
      else if (/^(deck|projekt|project)$/.test(h)) cols.deck = c;
      else if (/^unterpunkt\s*1$/.test(h)) cols.sub1 = c;
      else if (/^unterpunkt\s*2$/.test(h)) cols.sub2 = c;
      else if (/^unterpunkt\s*3$/.test(h)) cols.sub3 = c;
    }

    if (cols.title < 0) cols.title = 0;

    var startRow = headerIdx + (hasSubHeader ? 2 : 1);
    var items = [];

    for (var r = startRow; r < rows.length; r++) {
      var row = rows[r];
      if (!row || !row.length) continue;

      var title = cellText(row[cols.title]);
      if (!title) continue;

      var path = cols.path >= 0 ? cellText(row[cols.path]) : '';
      var dateParsed = cols.date >= 0 ? parseDateValue(row[cols.date]) : null;
      var inProgress = cols.inProgress >= 0 && isTruthyMark(cellText(row[cols.inProgress]));
      var markedDone = cols.done >= 0 && isTruthyMark(cellText(row[cols.done]));
      var markedArchived = cols.archived >= 0 && isTruthyMark(cellText(row[cols.archived]));
      var statusCell = cols.status >= 0 ? normHeader(cellText(row[cols.status])) : '';

      var isDone = markedDone || markedArchived || statusCell === 'done' || statusCell === 'erledigt' || statusCell === 'abgelegt' || statusCell === 'fertig';
      if (!isDone && (statusCell === 'in arbeit' || statusCell === 'aktiv')) {
        inProgress = true;
      }

      var categoryRaw = cols.category >= 0 ? cellText(row[cols.category]) : '';
      var element = parseCategory(categoryRaw, title, path);

      var effortRaw = cols.effort >= 0 ? parseInt(cellText(row[cols.effort]), 10) : 1;
      var rarity = (!isNaN(effortRaw) && effortRaw >= 1 && effortRaw <= 6) ? effortRaw : 1;

      var rawMoves = [];
      if (cols.sub1 >= 0 && cellText(row[cols.sub1])) rawMoves.push({ title: cellText(row[cols.sub1]), desc: '', power: 30 });
      if (cols.sub2 >= 0 && cellText(row[cols.sub2])) rawMoves.push({ title: cellText(row[cols.sub2]), desc: '', power: 30 });
      if (cols.sub3 >= 0 && cellText(row[cols.sub3])) rawMoves.push({ title: cellText(row[cols.sub3]), desc: '', power: 30 });

      var rawTitle = title.slice(0, 64);
      var smart = smartSplitTitleAndSubtasks(title, '', rawMoves);

      items.push({
        rowNumber: r + 1,
        title: smart.title,
        rawTitle: rawTitle,
        smartTitle: smart.title,
        folderPath: path,
        date: dateParsed,
        status: isDone ? 'done' : 'open',
        inProgress: !isDone && inProgress,
        element: element,
        rarity: rarity,
        deckName: cols.deck >= 0 ? cellText(row[cols.deck]) : '',
        moves: smart.moves,
        rawMoves: rawMoves,
        smartMoves: smart.moves
      });
    }

    return items;
  }

  function isTrelloDoneList(name) {
    return /erledigt|archiv|done|fertig/i.test(String(name || ''));
  }

  function guessTrelloElement(labels, listName, title) {
    var labelNames = Array.isArray(labels)
      ? labels.map(function (l) { return (l && typeof l === 'object') ? (l.name || '') : ''; }).join(' ')
      : '';
    var hay = (labelNames + ' ' + String(listName || '') + ' ' + String(title || '')).toLowerCase();
    if (/online shop|ratgeber|seo|newsletter|e-mail|news|blog|\bweb\b|webapp|website/.test(hay)) {
      return 'web';
    }
    if (/werbematerial|preisliste|messe|print|druck|flyer|brosch|visitenkart|bestellformular|notizblock/.test(hay)) {
      return 'print';
    }
    if (/linkedin|präsentation|praesentation|3d objekte|design|redesign|layout|grafik|fallbeispiel/.test(hay)) {
      return 'grafik';
    }
    if (/stammdaten|pim|gaeb|wettbewerb|markt|orga|urlaub|feedback|butler|vorlage/.test(hay)) {
      return 'orga';
    }
    return guessElement(title, listName);
  }

  function parseTrelloBoardJson(data) {
    var listMap = {};
    (data.lists || []).forEach(function (l) {
      if (l && l.id) listMap[l.id] = l;
    });

    var checklistMap = {};
    (data.checklists || []).forEach(function (cl) {
      if (cl && cl.id) checklistMap[cl.id] = cl;
    });

    var items = [];
    (data.cards || []).forEach(function (card, idx) {
      if (!card || !card.name) return;
      var list = card.idList ? listMap[card.idList] : null;
      if (list && list.closed) return;

      var listName = list && list.name ? String(list.name).trim() : '';
      var labels = Array.isArray(card.labels) ? card.labels : [];
      var hasDoneLabel = labels.some(function (l) {
        return l && /erledigt|done|fertig/i.test(l.name || '');
      });
      var isDone = !!card.closed || !!card.dueComplete || isTrelloDoneList(listName) || hasDoneLabel;

      var deckName = listName;
      if (isTrelloDoneList(listName)) {
        var altLabel = labels.find(function (l) {
          return l && l.name && !/erledigt|done|fertig/i.test(l.name);
        });
        deckName = altLabel ? String(altLabel.name).trim() : '';
      }

      var dateParsed = card.due ? parseDateValue({ raw: String(card.due).slice(0, 10) }) : null;

      var moves = [];
      if (Array.isArray(card.idChecklists)) {
        for (var ci = 0; ci < card.idChecklists.length && moves.length < 3; ci++) {
          var cl = checklistMap[card.idChecklists[ci]];
          if (!cl || !Array.isArray(cl.checkItems)) continue;
          var sorted = cl.checkItems.slice().sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); });
          for (var k = 0; k < sorted.length && moves.length < 3; k++) {
            var item = sorted[k];
            if (!item || !item.name) continue;
            moves.push({
              title: String(item.name).trim().slice(0, 48),
              desc: '',
              power: 30,
              done: item.state === 'complete'
            });
          }
        }
      }

      var folderPath = '';
      if (Array.isArray(card.attachments)) {
        for (var ai = 0; ai < card.attachments.length; ai++) {
          if (card.attachments[ai] && card.attachments[ai].url) {
            folderPath = String(card.attachments[ai].url).trim();
            break;
          }
        }
      }
      if (!folderPath && card.desc) {
        var urlMatch = /https?:\/\/[^\s>\x29\]]+/i.exec(String(card.desc));
        if (urlMatch) folderPath = urlMatch[0];
      }

      var isPriorityList = /jetzt|dringend|prio|nächste 14/i.test(listName);
      var rarity = moves.length ? 2 : (isPriorityList ? 2 : 1);
      var rawTitle = String(card.name).trim().slice(0, 64);
      var smart = smartSplitTitleAndSubtasks(card.name, card.desc || '', moves);

      items.push({
        rowNumber: idx + 1,
        title: smart.title,
        rawTitle: rawTitle,
        smartTitle: smart.title,
        folderPath: folderPath,
        date: dateParsed,
        status: isDone ? 'done' : 'open',
        inProgress: !isDone && isPriorityList,
        element: guessTrelloElement(labels, listName, card.name),
        rarity: rarity,
        deckName: deckName,
        moves: smart.moves,
        rawMoves: moves,
        smartMoves: smart.moves
      });
    });

    return items;
  }

  function parseJsonText(text, fileName) {
    var data;
    try {
      data = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
    } catch (e) {
      throw new Error('Ungültige JSON-Datei: ' + (e && e.message ? e.message : 'Syntaxfehler'));
    }

    if (data && Array.isArray(data.cards) && Array.isArray(data.lists)) {
      return {
        fileName: fileName,
        sheetName: data.name || 'Trello',
        sourceType: 'trello',
        items: parseTrelloBoardJson(data)
      };
    }

    if (Array.isArray(data)) {
      var listItems = data.map(function (obj, idx) {
        if (!obj || typeof obj !== 'object') return null;
        var title = String(obj.title || obj.name || obj.thema || '').trim();
        if (!title) return null;
        var path = String(obj.folderPath || obj.path || obj.pfad || obj.url || '').trim();
        var rawDate = obj.dueDate || obj.due || obj.date || obj.datum || '';
        var dateParsed = rawDate ? parseDateValue({ raw: String(rawDate) }) : null;
        var st = String(obj.status || '').toLowerCase();
        var isDone = !!obj.closed || !!obj.done || st === 'done' || st === 'erledigt' || st === 'abgelegt';
        var elem = parseCategory(obj.element || obj.category || obj.kategorie || '', title, path);
        var eff = parseInt(obj.rarity || obj.effort || obj.aufwand, 10);
        var rawMoves = Array.isArray(obj.moves) ? obj.moves.slice(0, 3) : [];
        var smart = smartSplitTitleAndSubtasks(title, obj.desc || obj.note || '', rawMoves);
        return {
          rowNumber: idx + 1,
          title: smart.title,
          rawTitle: title.slice(0, 64),
          smartTitle: smart.title,
          folderPath: path,
          date: dateParsed,
          status: isDone ? 'done' : 'open',
          inProgress: false,
          element: elem,
          rarity: (!isNaN(eff) && eff >= 1 && eff <= 6) ? eff : 1,
          deckName: String(obj.deckName || obj.deck || obj.list || '').trim(),
          moves: smart.moves,
          rawMoves: rawMoves,
          smartMoves: smart.moves
        };
      }).filter(Boolean);
      return {
        fileName: fileName,
        sheetName: 'JSON',
        sourceType: 'json',
        items: listItems
      };
    }

    throw new Error('Dieses JSON-Format wird nicht erkannt (erwartet wird ein Trello-Board-Export mit "cards" & "lists").');
  }

  function parseExcelFile(file) {
    if (!file) return Promise.reject(new Error('Keine Datei ausgewählt.'));
    var fileName = file.name || 'import.xlsx';
    var lower = fileName.toLowerCase();

    if (/\.json$/.test(lower)) {
      return file.text().then(function (txt) {
        return parseJsonText(txt, fileName);
      });
    }

    if (/\.csv$|\.tsv$/.test(lower)) {
      return file.text().then(function (txt) {
        var rows = parseCsvRows(txt);
        return {
          fileName: fileName,
          sheetName: 'CSV',
          sourceType: 'csv',
          items: parseRowsToItems(rows)
        };
      });
    }

    return file.arrayBuffer().then(unzipXlsx).then(function (entries) {
      var shared = parseSharedStrings(entries['xl/sharedstrings.xml']);
      var sheetInfo = resolveFirstSheet(entries);
      if (!sheetInfo) {
        throw new Error('Keine Tabelle in dieser .xlsx-Datei gefunden.');
      }
      var rows = parseWorksheetRows(sheetInfo.xmlText, shared);
      return {
        fileName: fileName,
        sheetName: sheetInfo.sheetName,
        sourceType: 'xlsx',
        items: parseRowsToItems(rows)
      };
    });
  }

  global.PokeExcelImport = {
    parseExcelFile: parseExcelFile,
    parseRowsToItems: parseRowsToItems,
    parseJsonText: parseJsonText
  };
})(window);
