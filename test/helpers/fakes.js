// In-memory fakes of the Google services the tool uses: SpreadsheetApp,
// DriveApp, DocumentApp, the Drive advanced service, Utilities, Session and
// MimeType, plus a settable clock. Only what the code uses, but strict where
// mistakes would hide:
//   - Utilities.computeDigest returns signed bytes (-128 to 127), like Apps Script.
//   - body.removeChild refuses to remove the last paragraph, like DocumentApp.
//   - a new or inserted paragraph copies the formatting of its neighbour, so
//     code that forgets to set heading, bold or link explicitly gets caught.
//   - setValues drops a leading apostrophe and turns number-like text into
//     numbers, the way Sheets does (unless the cells are formatted as text).
// Links look like Google's (/folders/<id>, /d/<id>) but live on fake.example.
const crypto = require("node:crypto");
const { quietConsole } = require("./load");

const MIME = {
  PDF: "application/pdf",
  GOOGLE_DOCS: "application/vnd.google-apps.document",
  GOOGLE_SHEETS: "application/vnd.google-apps.spreadsheet",
  FOLDER: "application/vnd.google-apps.folder",
  HTML: "text/html",
  PLAIN_TEXT: "text/plain",
};

const HEADINGS = ["NORMAL", "TITLE", "SUBTITLE", "HEADING1", "HEADING2", "HEADING3", "HEADING4", "HEADING5", "HEADING6"];

// Turns simple HTML into the text a PDF made from it would give back: one line
// per block element (p, div, h1-h6, li), tags stripped, entities decoded.
function htmlToLines(html) {
  const lines = [];
  const re = /<(p|div|h[1-6]|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(String(html))) !== null) {
    const text = m[2]
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&middot;/g, "·")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    lines.push(text);
  }
  return lines;
}

function iterator(list) {
  let i = 0;
  return { hasNext: () => i < list.length, next: () => list[i++] };
}

function createFakes(options = {}) {
  const clock = {
    now: options.start || Date.UTC(2026, 11, 10, 15, 0, 0),
    set(ms) { this.now = ms; },
    advance(ms) { this.now += ms; },
  };
  let counter = 0;
  // Mixed-case IDs, so code that lowercases an ID breaks in the tests.
  const newId = (prefix) => prefix + String(++counter).padStart(4, "0") + "xYz";

  const items = new Map(); // id -> { id, kind, name, mimeType, parentId, trashed, updated, size, pdfText, doc }
  const stats = { converts: 0, mutations: 0, docsCreated: 0, foldersCreated: 0, moves: 0 };
  const consoleFake = quietConsole();

  // ------------------------------------------------------------- Drive
  function urlFor(item) {
    if (item.kind === "folder") return "https://fake.example/drive/folders/" + item.id;
    if (item.mimeType === MIME.GOOGLE_DOCS) return "https://fake.example/document/d/" + item.id + "/edit";
    if (item.mimeType === MIME.GOOGLE_SHEETS) return "https://fake.example/spreadsheets/d/" + item.id + "/edit";
    return "https://fake.example/file/d/" + item.id + "/view?usp=drivesdk";
  }

  function addItem(fields) {
    const item = Object.assign({ trashed: false, updated: clock.now, size: 0, parentId: null }, fields);
    items.set(item.id, item);
    return item;
  }

  const root = addItem({ id: newId("root"), kind: "folder", name: "My Drive", mimeType: MIME.FOLDER });

  function children(folderId, kind) {
    return [...items.values()].filter((i) => i.parentId === folderId && i.kind === kind);
  }

  function folderObj(item) {
    return {
      getId: () => item.id,
      getName: () => item.name,
      getUrl: () => urlFor(item),
      isTrashed: () => item.trashed,
      getParents: () => iterator(item.parentId ? [folderObj(items.get(item.parentId))] : []),
      getFiles: () => iterator(children(item.id, "file").map(fileObj)),
      getFolders: () => iterator(children(item.id, "folder").map(folderObj)),
      getFilesByName: (name) => iterator(children(item.id, "file").filter((f) => f.name === name).map(fileObj)),
      getFoldersByName: (name) => iterator(children(item.id, "folder").filter((f) => f.name === name).map(folderObj)),
      createFolder: (name) => {
        stats.mutations++;
        stats.foldersCreated++;
        return folderObj(addItem({ id: newId("fold"), kind: "folder", name, mimeType: MIME.FOLDER, parentId: item.id }));
      },
      createFile: (blob) => {
        stats.mutations++;
        const fields = { id: newId("file"), kind: "file", name: blob.getName(), mimeType: blob.getContentType(), parentId: item.id, size: blob.size() };
        if (blob.isFakePdf) fields.pdfText = blob.pdfText;
        else fields.data = blob.getDataAsString();
        return fileObj(addItem(fields));
      },
    };
  }

  function fileObj(item) {
    return {
      getId: () => item.id,
      getName: () => item.name,
      getUrl: () => urlFor(item),
      getMimeType: () => item.mimeType,
      getLastUpdated: () => new Date(item.updated),
      getSize: () => item.size,
      isTrashed: () => item.trashed,
      getParents: () => iterator(item.parentId ? [folderObj(items.get(item.parentId))] : []),
      getBlob: () => {
        if (item.mimeType === MIME.PDF) return pdfBlob(item.name, item.pdfText);
        return blob(item.data || "", item.mimeType, item.name);
      },
      moveTo: (folder) => {
        stats.mutations++;
        stats.moves++;
        item.parentId = folder.getId();
        return fileObj(item);
      },
    };
  }

  function getItem(id, kind) {
    const item = items.get(id);
    if (!item || (kind && item.kind !== kind)) throw new Error("No item with the given ID could be found. Check the ID or your access.");
    return item;
  }

  const DriveApp = {
    getFileById: (id) => fileObj(getItem(id, "file")),
    getFolderById: (id) => folderObj(getItem(id, "folder")),
    getRootFolder: () => folderObj(root),
  };

  // ------------------------------------------------------------- blobs
  function blob(data, contentType, name) {
    const b = {
      data: String(data),
      contentType: contentType || MIME.PLAIN_TEXT,
      name: name || null,
      getName: () => b.name,
      setName: (n) => { b.name = n; return b; },
      getContentType: () => b.contentType,
      getDataAsString: () => b.data,
      getBytes: () => [...Buffer.from(b.data, "utf8")],
      size: () => Buffer.byteLength(b.data, "utf8"),
      getAs: (mime) => {
        if (mime !== MIME.PDF || b.contentType !== MIME.HTML) throw new Error("The fake only turns HTML into PDF.");
        const name = b.name ? b.name.replace(/\.[^.]*$/, "") + ".pdf" : null;
        return pdfBlob(name, htmlToLines(b.data).join("\n"));
      },
    };
    return b;
  }

  // A fake PDF: it carries the text that text recognition would find in it.
  function pdfBlob(name, text) {
    const b = {
      isFakePdf: true,
      pdfText: String(text || ""),
      name,
      getName: () => b.name,
      setName: (n) => { b.name = n; return b; },
      getContentType: () => MIME.PDF,
      getDataAsString: () => b.pdfText,
      getBytes: () => [...Buffer.from(b.pdfText, "utf8")],
      size: () => 2000 + Buffer.byteLength(b.pdfText, "utf8"),
      getAs: () => b,
    };
    return b;
  }

  // ------------------------------------------------------------- Docs
  function paragraph(text, from) {
    return { text: String(text), heading: from ? from.heading : "NORMAL", bold: from ? from.bold : false, link: from ? from.link : null };
  }

  function docItem(id) {
    const item = items.get(id);
    if (!item || item.mimeType !== MIME.GOOGLE_DOCS) throw new Error("Document is missing (perhaps it was deleted, or you don't have read access?)");
    return item;
  }

  function paragraphObj(p) {
    const self = {
      _p: p,
      getType: () => "PARAGRAPH",
      asParagraph: () => self,
      getHeading: () => p.heading,
      setHeading: (h) => {
        if (!HEADINGS.includes(h)) throw new Error("Unknown heading " + h);
        stats.mutations++;
        p.heading = h;
        return self;
      },
      getText: () => p.text,
      setText: (t) => { stats.mutations++; p.text = String(t); return self; },
      editAsText: () => ({
        getText: () => p.text,
        setBold: (b) => { stats.mutations++; p.bold = !!b; },
        setLinkUrl: (u) => { stats.mutations++; p.link = u || null; },
      }),
    };
    return self;
  }

  function bodyObj(item) {
    const list = item.doc.paragraphs;
    const body = {
      getNumChildren: () => list.length,
      getChild: (i) => {
        if (i < 0 || i >= list.length) throw new Error("Child index (" + i + ") must be less than the number of child elements (" + list.length + ").");
        return paragraphObj(list[i]);
      },
      appendParagraph: (text) => {
        stats.mutations++;
        const p = paragraph(text, list[list.length - 1]);
        list.push(p);
        return paragraphObj(p);
      },
      insertParagraph: (index, text) => {
        if (index < 0 || index > list.length) throw new Error("Index out of range.");
        stats.mutations++;
        const p = paragraph(text, list[index] || list[index - 1]);
        list.splice(index, 0, p);
        return paragraphObj(p);
      },
      removeChild: (child) => {
        const at = list.indexOf(child._p);
        if (at < 0) throw new Error("Element is not a child of this body.");
        if (list.length === 1) throw new Error("Can't remove the last paragraph in a document section.");
        stats.mutations++;
        list.splice(at, 1);
        return body;
      },
      getText: () => list.map((p) => p.text).join("\n"),
    };
    return body;
  }

  // A Doc can't be used after saveAndClose (strict on purpose, so code that
  // reads a closed Doc fails here too).
  function docObj(item) {
    let closed = false;
    const open = () => {
      if (closed) throw new Error("Document is closed, its contents cannot be updated.");
    };
    return {
      getId: () => { open(); return item.id; },
      getName: () => { open(); return item.name; },
      getUrl: () => { open(); return urlFor(item); },
      getBody: () => { open(); return bodyObj(item); },
      saveAndClose: () => { open(); closed = true; },
    };
  }

  function newDocItem(name, parentId, lines) {
    return addItem({
      id: newId("doc"), kind: "file", name, mimeType: MIME.GOOGLE_DOCS, parentId,
      doc: { paragraphs: (lines && lines.length ? lines : [""]).map((t) => paragraph(t)) },
    });
  }

  const DocumentApp = {
    ParagraphHeading: Object.fromEntries(HEADINGS.map((h) => [h, h])),
    ElementType: { PARAGRAPH: "PARAGRAPH", LIST_ITEM: "LIST_ITEM", TABLE: "TABLE" },
    create: (name) => {
      stats.mutations++;
      stats.docsCreated++;
      return docObj(newDocItem(name, root.id));
    },
    openById: (id) => docObj(docItem(id)),
  };

  // The Drive advanced service: Files.create turns a fake PDF into a fake Doc.
  const Drive = {
    Files: {
      create: (resource, media, optional) => {
        if (resource.mimeType !== MIME.GOOGLE_DOCS) throw new Error("The fake only converts to Google Docs.");
        if (!media || !media.isFakePdf) throw new Error("The fake only converts fake PDFs.");
        const parent = getItem(resource.parents[0], "folder");
        if (!optional || optional.ocrLanguage !== "en") throw new Error("Expected ocrLanguage en.");
        stats.mutations++;
        stats.converts++;
        const item = newDocItem(resource.name, parent.id, media.pdfText ? media.pdfText.split("\n") : [""]);
        return { id: item.id, name: item.name, mimeType: item.mimeType };
      },
    },
  };

  // -------------------------------------------------------- Utilities
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function formatDate(date, tz, pattern) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
    }).formatToParts(new Date(date.getTime()));
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    const pad = (n) => String(n).padStart(2, "0");
    const v = { yyyy: String(get("year")), MMMM: MONTHS[get("month") - 1], MM: pad(get("month")), dd: pad(get("day")), d: String(get("day")), HH: pad(get("hour") % 24), mm: pad(get("minute")), ss: pad(get("second")) };
    return pattern.replace(/yyyy|MMMM|MM|dd|d|HH|mm|ss/g, (t) => v[t]);
  }

  const Utilities = {
    DigestAlgorithm: { SHA_256: "SHA_256" },
    Charset: { UTF_8: "UTF_8" },
    newBlob: (data, contentType, name) => blob(data, contentType, name),
    computeDigest: (algorithm, text, charset) => {
      if (algorithm !== "SHA_256" || charset !== "UTF_8") throw new Error("The fake only does SHA-256 of UTF-8 text.");
      return [...crypto.createHash("sha256").update(String(text), "utf8").digest()].map((b) => (b > 127 ? b - 256 : b));
    },
    formatDate,
  };

  const Session = { getScriptTimeZone: () => "America/New_York" };

  // ------------------------------------------------------ Spreadsheet
  const sheets = [];
  const ui = {
    alerts: [],
    menus: [],
    responses: (options.alertResponses || []).slice(),
    ButtonSet: { OK: "OK", OK_CANCEL: "OK_CANCEL", YES_NO: "YES_NO" },
    Button: { OK: "OK", CANCEL: "CANCEL", YES: "YES", NO: "NO" },
    alert(title, message) {
      ui.alerts.push({ title, message });
      return ui.responses.length ? ui.responses.shift() : "OK";
    },
    createMenu(name) {
      const menu = { name, items: [] };
      const builder = {
        addItem: (caption, fn) => { menu.items.push([caption, fn]); return builder; },
        addSeparator: () => { menu.items.push(["---", null]); return builder; },
        addToUi: () => { ui.menus.push(menu); },
      };
      return builder;
    },
  };

  function sheetObj(sh) {
    const lastRow = () => {
      for (let r = sh.data.length - 1; r >= 0; r--) if ((sh.data[r] || []).some((v) => v !== "" && v !== null && v !== undefined)) return r + 1;
      return 0;
    };
    const lastColumn = () => {
      let max = 0;
      for (const row of sh.data) for (let c = (row || []).length - 1; c >= 0; c--) if (row[c] !== "" && row[c] !== null && row[c] !== undefined) { max = Math.max(max, c + 1); break; }
      return max;
    };
    function rangeObj(row, col, numRows, numCols) {
      return {
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const line = [];
            for (let c = 0; c < numCols; c++) {
              const v = (sh.data[row - 1 + r] || [])[col - 1 + c];
              line.push(v === undefined || v === null ? "" : v);
            }
            out.push(line);
          }
          return out;
        },
        setValues: (values) => {
          if (values.length !== numRows || values.some((v) => v.length !== numCols)) {
            throw new Error("The number of rows or columns in the data does not match the range.");
          }
          sh.writes++;
          for (let r = 0; r < numRows; r++) {
            while (sh.data.length < row + r) sh.data.push([]);
            const target = sh.data[row - 1 + r];
            for (let c = 0; c < numCols; c++) {
              let v = values[r][c];
              const asText = sh.textCells.has(row + r + "," + (col + c));
              if (typeof v === "string" && v.startsWith("'")) v = v.slice(1);
              else if (typeof v === "string" && !asText && /^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v)) v = Number(v);
              target[col - 1 + c] = v;
            }
          }
        },
        setValue: (v) => rangeObj(row, col, 1, 1).setValues([[v]]),
        setNumberFormat: (format) => {
          for (let r = 0; r < numRows; r++) for (let c = 0; c < numCols; c++) {
            if (format === "@") sh.textCells.add(row + r + "," + (col + c));
          }
        },
      };
    }
    return {
      getName: () => sh.name,
      getLastRow: lastRow,
      getLastColumn: lastColumn,
      getDataRange: () => rangeObj(1, 1, Math.max(1, lastRow()), Math.max(1, lastColumn())),
      getRange: (row, col, numRows, numCols) => rangeObj(row, col, numRows || 1, numCols || 1),
      clear: () => { sh.writes++; sh.data = []; sh.textCells = new Set(); },
    };
  }

  const spreadsheetItem = addItem({ id: newId("sheet"), kind: "file", name: options.sheetName || "Profile Builder (practice)", mimeType: MIME.GOOGLE_SHEETS, parentId: root.id });
  const spreadsheet = {
    getId: () => spreadsheetItem.id,
    getUrl: () => urlFor(spreadsheetItem),
    getSheets: () => sheets.map(sheetObj),
    getSheetByName: (name) => {
      const sh = sheets.find((s) => s.name === name);
      return sh ? sheetObj(sh) : null;
    },
    insertSheet: (name) => {
      if (sheets.some((s) => s.name === name)) throw new Error("A sheet with the name \"" + name + "\" already exists.");
      const sh = { name, data: [], textCells: new Set(), writes: 0 };
      sheets.push(sh);
      return sheetObj(sh);
    },
  };

  const SpreadsheetApp = {
    getActive: () => spreadsheet,
    getActiveSpreadsheet: () => spreadsheet,
    getUi: () => ui,
  };

  // ----------------------------------------------------- test helpers
  const helpers = {
    clock,
    stats,
    ui,
    items,
    root,
    console: consoleFake,
    // The values of a tab (what getValues would give), or null.
    tab(name) {
      const sh = sheets.find((s) => s.name === name);
      return sh ? sheetObj(sh).getDataRange().getValues() : null;
    },
    // Sets a tab's values directly, the way a person typing or importing would.
    setTab(name, values) {
      let sh = sheets.find((s) => s.name === name);
      if (!sh) { sh = { name, data: [], textCells: new Set(), writes: 0 }; sheets.push(sh); }
      sh.data = values.map((r) => r.slice());
    },
    setCell(name, row, col, value) {
      const sh = sheets.find((s) => s.name === name);
      while (sh.data.length < row) sh.data.push([]);
      sh.data[row - 1][col - 1] = value;
    },
    sheetWrites(name) {
      const sh = sheets.find((s) => s.name === name);
      return sh ? sh.writes : 0;
    },
    // Drive helpers for tests.
    folder(id) { return items.get(id); },
    childrenOf(id) { return [...items.values()].filter((i) => i.parentId === id); },
    findByName(name) { return [...items.values()].filter((i) => i.name === name); },
    addFolder(parentId, name) { return addItem({ id: newId("fold"), kind: "folder", name, mimeType: MIME.FOLDER, parentId }); },
    addPdf(parentId, name, text, extra = {}) {
      return addItem(Object.assign({ id: newId("file"), kind: "file", name, mimeType: MIME.PDF, parentId, pdfText: text, size: 2000 + text.length }, extra));
    },
    addDoc(parentId, name, lines) { return newDocItem(name, parentId, lines); },
    addFile(parentId, name, mimeType, data) {
      return addItem({ id: newId("file"), kind: "file", name, mimeType, parentId, data: String(data || ""), size: String(data || "").length });
    },
    linkOf(item) { return urlFor(item); },
    trash(id) { items.get(id).trashed = true; },
    // Changes a file as a new download would: new content, new last-updated time.
    redownload(id, text) {
      const item = items.get(id);
      if (text !== undefined) item.pdfText = text;
      item.updated = clock.now;
    },
    paragraphs(docId) { return items.get(docId).doc.paragraphs.map((p) => Object.assign({}, p)); },
    // Writes a line at the end of a Doc, the way a counselor would under My notes.
    typeAtEnd(docId, text) { items.get(docId).doc.paragraphs.push({ text, heading: "NORMAL", bold: false, link: null }); },
    // A Doc as plain text: headings marked with #, bold with **, links in <>.
    docText(docId) {
      const marks = { TITLE: "# ", HEADING1: "## ", HEADING2: "### ", HEADING3: "#### " };
      const out = [];
      for (const p of items.get(docId).doc.paragraphs) {
        let line = (marks[p.heading] || "") + (p.bold ? "**" + p.text + "**" : p.text);
        if (p.link) line += " <" + p.link + ">";
        if (marks[p.heading] && p.heading !== "TITLE" && out.length) out.push("");
        out.push(line);
      }
      return out.join("\n") + "\n";
    },
    idFromUrl(url) {
      const m = /\/(?:folders|d)\/([^/?#]+)/.exec(String(url));
      return m ? m[1] : null;
    },
  };

  const globals = { SpreadsheetApp, DriveApp, DocumentApp, Drive, Utilities, Session, MimeType: MIME, console: consoleFake };
  return Object.assign({ globals }, helpers);
}

module.exports = { createFakes, htmlToLines, MIME };
