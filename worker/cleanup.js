// Cancella ciò che ha superato il tempo di conservazione. Parte dalle richieste, al massimo una volta l'ora per
// istanza: i cron gratuiti dell'account sono finiti, e una promessa scritta nell'informativa va mantenuta comunque.
import { gameDay } from '../public/js/logic.js';

const DAY = 864e5,
  KEEP = { daily: 30, ghosts: 90, leagues: 90 };
export const before = (/** @type {number} */ days) => Date.now() - days * DAY;
/** I fantasmi creati prima di questo istante sono scaduti, anche se non ancora cancellati. */
export const ghostLimit = () => before(KEEP.ghosts);

export async function cleanup(env) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM daily WHERE day < ?1').bind(gameDay(new Date(before(KEEP.daily)))),
    env.DB.prepare('DELETE FROM ghosts WHERE created < ?1').bind(ghostLimit()),
    env.DB.prepare('DELETE FROM league_times WHERE updated < ?1').bind(before(KEEP.leagues)),
    env.DB.prepare('DELETE FROM leagues WHERE created < ?1 AND code NOT IN (SELECT code FROM league_times)').bind(before(KEEP.leagues)),
  ]);
}
