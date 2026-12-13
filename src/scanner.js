// 增量扫描器：按文件记录读取偏移，只解析新增的行；结果持久化到磁盘缓存，重启秒开。
const fs = require('fs');
const path = require('path');

const CACHE_VERSION = 8;

class Scanner {
  constructor(providers, cacheFile) {
    this.providers = providers;
    this.cacheFile = cacheFile;
    this.files = {}; // path -> { provider, size, mtimeMs, offset, state, events, meta }
    this.busy = false;
    this.dirty = false;
    this.load();
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
      if (raw.version === CACHE_VERSION) this.files = raw.files || {};
    } catch (_) {
      /* 无缓存 */
    }
  }

  save() {
    if (!this.dirty) return;
    try {
      fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true });
      const tmp = this.cacheFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ version: CACHE_VERSION, files: this.files }));
      fs.renameSync(tmp, this.cacheFile);
      this.dirty = false;
    } catch (e) {
      console.error('[scanner] save cache failed', e.message);
    }
  }

  async scan(onProgress) {
    if (this.busy) return false;
    this.busy = true;
    let changed = false;
    try {
      for (const prov of this.providers) {
        let list = [];
        try {
          list = await prov.listFiles();
        } catch (e) {
          console.error(`[${prov.id}] listFiles`, e.message);
        }
        const alive = new Set(list);
        // 移除已被删除的文件
        for (const f of Object.keys(this.files)) {
          if (this.files[f].provider === prov.id && !alive.has(f)) {
            delete this.files[f];
            changed = true;
          }
        }
        let i = 0;
        for (const file of list) {
          i++;
          let st;
          try {
            st = fs.statSync(file);
          } catch (_) {
            continue;
          }
          let rec = this.files[file];
          if (rec && rec.size === st.size && rec.mtimeMs === st.mtimeMs) continue;
          if (!rec || st.size < rec.offset) {
            rec = this.files[file] = {
              provider: prov.id,
              size: 0,
              mtimeMs: 0,
              offset: 0,
              state: prov.initState(file),
              events: [],
              meta: { key: prov.keyFor ? prov.keyFor(file) : file },
            };
          }
          if (onProgress) onProgress({ provider: prov.id, done: i, total: list.length });
          await this.readFrom(prov, file, rec, st.size);
          rec.size = st.size;
          rec.mtimeMs = st.mtimeMs;
          changed = true;
          // 让出事件循环，保持界面响应
          if (i % 5 === 0) await new Promise((r) => setImmediate(r));
        }
      }
    } finally {
      this.busy = false;
    }
    if (changed) {
      this.dirty = true;
      this.save();
    }
    return changed;
  }

  readFrom(prov, file, rec, size) {
    return new Promise((resolve) => {
      if (size <= rec.offset) return resolve();
      const stream = fs.createReadStream(file, { start: rec.offset, end: size - 1 });
      let buf = Buffer.alloc(0);
      let consumed = rec.offset;
      stream.on('data', (chunk) => {
        buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
        let start = 0;
        let nl;
        while ((nl = buf.indexOf(10, start)) !== -1) {
          const lineBuf = buf.subarray(start, nl);
          consumed += nl - start + 1;
          start = nl + 1;
          if (lineBuf.length < 2) continue;
          // 预过滤：只解析 provider 关心的行（大文件提速关键）
          if (prov.quickFilter && !prov.quickFilter(lineBuf)) continue;
          let obj;
          try {
            obj = JSON.parse(lineBuf.toString('utf8'));
          } catch (_) {
            continue;
          }
          try {
            prov.parse(obj, rec, file);
          } catch (e) {
            /* 忽略单行异常 */
          }
        }
        buf = buf.subarray(start);
      });
      stream.on('end', () => {
        rec.offset = consumed; // 末尾未写完的半行下次再读
        resolve();
      });
      stream.on('error', () => resolve());
    });
  }

  // 汇总所有事件 + 会话元信息（对带全局消息 ID 的事件跨文件去重，防止分叉会话重复计费）
  collect() {
    const events = [];
    const seenById = new Map();
    const sessions = {};
    const extras = {};
    for (const [file, rec] of Object.entries(this.files)) {
      const prov = this.providers.find((p) => p.id === rec.provider);
      if (!prov) continue;
      const key = rec.meta.key || file;
      for (const e of rec.events) {
        if (!e) continue;
        e.s = key;
        e.p = rec.provider;
        if (e.id) {
          const gid = rec.provider + ':' + e.id;
          const idx = seenById.get(gid);
          if (idx !== undefined) {
            const prev = events[idx];
            if ((e.o || 0) > (prev.o || 0) || ((e.o || 0) === (prev.o || 0) && (e.t || 0) > (prev.t || 0))) {
              events[idx] = e;
            }
            continue;
          }
          seenById.set(gid, events.length);
        }
        events.push(e);
      }
      if (rec.events.length) {
        const s = (sessions[key] = sessions[key] || {
          key,
          provider: rec.provider,
          title: '',
          project: '',
          background: false,
        });
        Object.assign(s, {
          title: rec.meta.title || s.title,
          project: rec.meta.project || s.project,
          background: !!rec.meta.background,
          kind: rec.meta.kind || s.kind,
        });
      }
      if (prov.extra) prov.extra(rec, extras);
    }
    for (const prov of this.providers) {
      if (prov.catalog) prov.catalog(extras);
    }
    return { events, sessions, extras };
  }
}

module.exports = { Scanner };
