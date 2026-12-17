// 허풍 주점 실시간 연결 (Firebase Realtime Database)
// 네온 베이와 같은 Firebase를 쓰고, rooms/bluffbar-v1 아래만 사용합니다.
// 네온 베이 방 코드는 영문 대문자와 숫자만 쓰므로 서로 겹치지 않습니다.
window.BarNet = {
  async connect() {
    const cfg = window.NB_FIREBASE;
    if (!cfg || !cfg.databaseURL) throw new Error('config');
    const V = '10.12.2';
    const add = f => new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://www.gstatic.com/firebasejs/' + V + '/' + f;
      s.onload = ok; s.onerror = () => no(new Error('sdk'));
      document.head.appendChild(s);
    });
    const late = new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000));
    await Promise.race([add('firebase-app-compat.js').then(() => add('firebase-database-compat.js')), late]);

    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
    const db = firebase.database(app), all = db.ref('rooms/bluffbar-v1/p');
    const id = all.push().key, me = all.child(id);
    const others = new Map(), own = {}, peerCbs = [], connCbs = [], errCbs = [];
    let dirty = {}, timer = 0, online = false, offset = 0, dead = false;

    const fail = e => {
      console.error('BarNet', e);
      if (dead || !/permission/i.test(String(e && (e.code || e.message) || e))) return;
      dead = true; errCbs.forEach(f => f({ code: 'not_granted', message: String(e) }));
    };
    const tell = () => peerCbs.forEach(f => f());
    const flush = () => {
      timer = 0;
      if (!online || dead) return;
      const out = { ts: firebase.database.ServerValue.TIMESTAMP };
      for (const k in dirty) out[k] = k in own ? JSON.stringify(own[k]) : null;
      dirty = {};
      me.update(out).catch(fail);
    };
    const soon = () => { if (!timer) timer = setTimeout(flush, 90); };
    const read = s => {
      const v = s.val() || {}, p = {};
      for (const k in v) if (k !== 'ts' && typeof v[k] === 'string' && v[k].length < 5000) try { p[k] = JSON.parse(v[k]); } catch {}
      others.set(s.key, { t: +v.ts || 0, p });
      tell();
    };

    db.ref('.info/serverTimeOffset').on('value', s => { offset = +s.val() || 0; });
    all.on('child_added', s => { if (s.key !== id) read(s); }, fail);
    all.on('child_changed', s => { if (s.key !== id) read(s); });
    all.on('child_removed', s => { others.delete(s.key); tell(); });
    db.ref('.info/connected').on('value', s => {
      online = !!s.val();
      if (online) { me.onDisconnect().remove(); for (const k in own) dirty[k] = 1; clearTimeout(timer); flush(); }
      connCbs.forEach(f => f(online));
    });
    setInterval(soon, 15000); // 접속 중 표시
    addEventListener('pagehide', () => { me.remove().catch(() => {}); });
    addEventListener('pageshow', e => { if (e.persisted) { for (const k in own) dirty[k] = 1; soon(); } });
    // 비정상 종료로 남은 오래된 기록 정리
    all.once('value', s => s.forEach(c => { const t = +(c.val() || {}).ts || 0; if (c.key !== id && Date.now() + offset - t > 6e5) c.ref.remove().catch(() => {}); })).catch(fail);

    return {
      peers() {
        const now = Date.now() + offset, out = [{ peer: id, sameTab: true, kind: 'viewer', presence: own }];
        for (const [k, o] of others) if (now - o.t < 75000) out.push({ peer: k, sameTab: false, kind: 'viewer', presence: o.p });
        return out;
      },
      presence(patch) {
        for (const k in patch) {
          if (patch[k] == null) delete own[k]; else own[k] = patch[k];
          dirty[k] = 1;
        }
        soon();
        return Promise.resolve();
      },
      onPeers(f, err) { peerCbs.push(f); if (err) errCbs.push(err); setTimeout(f, 0); },
      onConnection(f, err) { connCbs.push(f); if (err) errCbs.push(err); setTimeout(() => f(online), 0); }
    };
  }
};
