import { SCHOOL, GENERAL } from './bank.mjs';
import { TIERS, matchAnswer, etDate, resetAt, PREVIEW_MS, ROUND_MS } from './rules.mjs';

const BANK = new Map([...SCHOOL, ...GENERAL].map(p => [p.id, p]));
const mod = (n, m) => ((n % m) + m) % m;

// Fixed shuffle, so everyone gets the same set on the same day.
function shuffled(list, seed) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const ORDER = shuffled(GENERAL, 20261212);

// Count school days only (Mon 5 Jan 1970 = 0). Weekends replay Friday's dive,
// so no questions are used up when school is out.
function schoolDay(date) {
  const days = Math.round(Date.parse(date) / 86400000) - 4;
  return Math.floor(days / 7) * 5 + Math.min(mod(days, 7), 4);
}

// Six general questions plus one Swords question per dive.
function dailySet(day) {
  const set = Array.from({ length: 6 }, (_, i) => ORDER[mod(day * 6 + i, ORDER.length)]);
  set.splice(mod(day, 6) + 1, 0, SCHOOL[mod(day, SCHOOL.length)]);
  return set;
}

function practiceSet() {
  const seed = () => 1 + Math.floor(Math.random() * 1e6);
  const school = SCHOOL[Math.floor(Math.random() * SCHOOL.length)];
  return shuffled([...shuffled(GENERAL, seed()).slice(0, 6), school], seed());
}
const strip = set => set.map(({ id, text }) => ({ id, text }));
const runs = {};
const storagePrefix = new URL('.', import.meta.url).pathname + 'ok:pages2:';

function readRun(mode) {
  try {
    return JSON.parse(localStorage.getItem(storagePrefix + mode));
  } catch {
    return runs[mode];
  }
}

function saveRun(run) {
  runs[run.mode] = run;
  try {
    localStorage.setItem(storagePrefix + run.mode, JSON.stringify(run));
  } catch {
    // Keep this dive playable when browser storage is unavailable.
  }
}

function puzzle(date) {
  const dayNumber = Math.floor((Date.parse(date) - Date.parse('2026-07-16')) / 86400000) + 1;
  return { date, dayNumber, resetsAt: resetAt(date), prompts: strip(dailySet(schoolDay(date))) };
}

export function localGame(path, data = {}) {
  const now = Date.now();
  const date = etDate(new Date(now));
  const [action, query] = path.split('?');
  if (action === 'today') return puzzle(date);

  let run;
  if (action === 'start') {
    const mode = data.practice === true ? 'practice' : 'daily';
    run = readRun(mode);
    if (mode === 'practice' || run?.date !== date) {
      const base = puzzle(date);
      if (mode === 'practice') base.prompts = strip(practiceSet());
      run = { ...base, runId: crypto.randomUUID(), mode, round: 0,
        roundStart: now + PREVIEW_MS, pausedAt: null, completed: false, results: [] };
      saveRun(run);
    }
  } else {
    const id = data.runId ?? new URLSearchParams(query).get('run');
    run = [readRun('daily'), readRun('practice')].find(entry => entry?.runId === id);
    if (!run) throw new Error('Dive not found on this browser.');
  }

  switch (action) {
    case 'start':
    case 'state':
      return run;
    case 'pause':
      if (data.paused === true && !run.pausedAt && run.roundStart !== null && now <= run.roundStart + ROUND_MS) {
        run.pausedAt = now;
      } else if (data.paused === false && run.pausedAt) {
        run.roundStart += now - run.pausedAt;
        run.pausedAt = null;
      }
      saveRun(run);
      return run;
    case 'next':
      if (run.pausedAt) throw new Error('Close the menu to resume your dive.');
      if (!run.completed && run.roundStart === null) {
        run.roundStart = now + PREVIEW_MS;
        saveRun(run);
      }
      return run;
    case 'answer': {
      if (run.pausedAt) throw new Error('Close the menu to resume your dive.');
      if (run.completed || run.roundStart === null || data.round !== run.round) {
        return { state: run, alreadyScored: true };
      }
      if (now < run.roundStart) throw new Error('The answer window has not opened yet.');
      const prompt = BANK.get(run.prompts[run.round].id);
      const raw = String(data.answer ?? '').trim().slice(0, 256);
      const late = now > run.roundStart + ROUND_MS;
      const timely = !late || (data.timeout === true && now <= run.roundStart + ROUND_MS + 1500);
      const match = raw && timely ? matchAnswer(raw, prompt.answers) : null;
      if (!match && raw && !late && !data.timeout) return { rejected: true, message: `"${raw}": no echo. try again` };
      if (match?.correction && !data.confirm && !late && !data.timeout && data.previewCorrection !== false) {
        return { correction: match.answer, original: raw };
      }
      const result = { round: run.round, rawAnswer: raw || null, answer: match?.answer ?? null,
        tier: match?.tier ?? null, score: match ? TIERS[match.tier].score : 0,
        promptText: prompt.text };
      run.results.push(result);
      run.round++;
      run.roundStart = null;
      run.completed = run.round === run.prompts.length;
      saveRun(run);
      return { result, state: run };
    }
    case 'review':
      if (!run.completed) throw new Error('Finish your dive before opening the answer sheet.');
      return { prompts: run.prompts.map(({ id }) => BANK.get(id)).map(prompt => ({
        ...prompt,
        answers: prompt.answers.map(answer => ({ ...answer, score: TIERS[answer.tier].score }))
          .sort((a, b) => b.score - a.score || a.answer.localeCompare(b.answer)),
      })), betterThan: null };
    default:
      throw new Error('Unsupported game action.');
  }
}
