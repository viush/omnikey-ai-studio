const fs = require('fs');
const path = require('path');

class LocalStorage {
  constructor(userDataDir) {
    this.dir = path.join(userDataDir, 'ai-desktop-data');
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  _filePath(name) {
    const safe = name.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.dir, `${safe}.json`);
  }

  load(name, fallback) {
    try {
      const fp = this._filePath(name);
      if (!fs.existsSync(fp)) return fallback;
      const raw = fs.readFileSync(fp, 'utf8');
      return JSON.parse(raw);
    } catch (err) {
      console.error(`Failed to load ${name}:`, err);
      return fallback;
    }
  }

  save(name, data) {
    try {
      const fp = this._filePath(name);
      const tmp = `${fp}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, fp);
      return { ok: true };
    } catch (err) {
      console.error(`Failed to save ${name}:`, err);
      return { ok: false, error: err.message };
    }
  }
}

module.exports = { LocalStorage };
