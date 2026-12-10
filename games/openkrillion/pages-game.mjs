import { DEMO } from './demo.mjs';
import { TIERS, matchAnswer, etDate, resetAt, PREVIEW_MS, ROUND_MS } from './rules.mjs';

const prompts = DEMO.prompts.map(({ id, text }) => ({ id, text }));
const runs = {};
const storagePrefix = new URL('.', import.meta.url).pathname + 'ok:pages:';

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
  return { date, dayNumber, sample: true, source: DEMO.source, resetsAt: resetAt(date), prompts };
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
      run = { ...puzzle(date), runId: crypto.randomUUID(), mode, round: 0,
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
      const prompt = DEMO.prompts[run.round];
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
      run.completed = run.round === prompts.length;
      saveRun(run);
      return { result, state: run };
    }
    case 'review':
      if (!run.completed) throw new Error('Finish your dive before opening the answer sheet.');
      return { prompts: DEMO.prompts.map(prompt => ({
        ...prompt,
        answers: prompt.answers.map(answer => ({ ...answer, score: TIERS[answer.tier].score }))
          .sort((a, b) => b.score - a.score || a.answer.localeCompare(b.answer)),
      })), betterThan: null };
    default:
      throw new Error('Unsupported game action.');
  }
}
