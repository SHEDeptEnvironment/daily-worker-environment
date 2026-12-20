// Daily Worker - backend Google Sheets. Tempel di Extensions > Apps Script pada Spreadsheet Anda.
const ACCESS_CODE = 'ganti-kode-ini'; // WAJIB diganti. Kode ini dibagikan ke tim.
const SHEETS = {
  tasks: ['id','date','pic','group','type','time','desc','status','result','by','at'],
  attendance: ['id','date','member','status','note','by','at'],
  members: ['name','group'], groups: ['name'], types: ['name'], settings: ['key','value']
};
const SEED = {members:[['Budi Santoso',''],['Siti Rahma','']], groups:[['Tim Administrasi'],['Tim Operasional']],
  types:[['Administrasi'],['Koordinasi'],['Inspeksi'],['Pelaporan'],['Lainnya']]};

function sh_(n){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(n);
  if (!s) {
    s = ss.insertSheet(n); const c = SHEETS[n].length;
    s.getRange(1,1,s.getMaxRows(),c).setNumberFormat('@'); // semua teks, tanggal tidak berubah format
    s.appendRow(SHEETS[n]); s.setFrozenRows(1);
    s.getRange(1,1,1,c).setFontWeight('bold').setBackground('#0b7a3e').setFontColor('#ffffff');
    (SEED[n]||[]).forEach(r => s.appendRow(r));
  }
  return s;
}
function read_(n){
  const v = sh_(n).getDataRange().getValues(), h = v.shift();
  return v.filter(r => r[0] !== '').map(r => { const o = {}; h.forEach((k,i) => o[k] = String(r[i])); return o; });
}
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e){ return handle_(e.parameter); }
function doPost(e){ return handle_(JSON.parse(e.postData.contents)); }

function handle_(p){
  if (p.code !== ACCESS_CODE) return out_({error:'Kode akses salah'});
  const L = LockService.getScriptLock(); L.waitLock(20000);
  try {
    const P = PropertiesService.getScriptProperties();
    if (p.action === 'ping') return out_({v: P.getProperty('v') || '0'});
    if (p.action === 'all') {
      const r = {v: P.getProperty('v') || '0'};
      Object.keys(SHEETS).forEach(n => r[n] = read_(n));
      return out_(r);
    }
    const cols = SHEETS[p.sheet]; if (!cols) throw new Error('Sheet tidak dikenal');
    const s = sh_(p.sheet), last = s.getLastRow();
    const ids = s.getRange(1,1,last,1).getValues().map(x => String(x[0]));
    if (p.action === 'save') {
      const vals = cols.map(c => p.row[c] == null ? '' : String(p.row[c])), i = ids.indexOf(String(p.row[cols[0]]));
      if (i > 0) s.getRange(i+1,1,1,cols.length).setValues([vals]); else s.appendRow(vals);
    } else if (p.action === 'del') {
      const i = ids.indexOf(String(p.key)); if (i > 0) s.deleteRow(i+1);
    } else throw new Error('Aksi tidak dikenal');
    const v = String(Date.now()); P.setProperty('v', v);
    return out_({ok:1, v});
  } catch (err) { return out_({error:String(err)}); }
  finally { L.releaseLock(); }
}
