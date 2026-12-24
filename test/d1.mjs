// D1 di prova: la stessa interfaccia usata dal Worker, su SQLite in memoria
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const sql = (f) => fs.readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8');
export function d1() {
  const db = new DatabaseSync(':memory:');
  const up = () => db.exec(sql('0001_online.sql'));
  up();
  return {
    up,
    down: () => db.exec(sql('down/0001_online.sql')),
    all: (q) => db.prepare(q).all(),
    exec: (q) => db.exec(q),
    prepare(q) {
      let args = [];
      const st = {
        bind: (...a) => ((args = a), st),
        first: async () => db.prepare(q).get(...args) ?? null,
        all: async () => ({ results: db.prepare(q).all(...args) }),
        run: async () => ({ meta: { changes: Number(db.prepare(q).run(...args).changes) } }),
      };
      return st;
    },
    batch: async (list) => Promise.all(list.map((s) => s.run())),
  };
}
