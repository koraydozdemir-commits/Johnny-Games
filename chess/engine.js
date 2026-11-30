// A small promise wrapper around the Stockfish worker.
export class Engine {
  constructor(url = "chess/engine/stockfish.js#stockfish.wasm") { this.url = url; this.worker = null; this.queue = Promise.resolve(); }
  start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      const fail = () => { this.stop(); reject(new Error("The chess engine could not start on this device.")); };
      const timer = setTimeout(fail, 20000);
      try { this.worker = new Worker(this.url); } catch (_) { clearTimeout(timer); fail(); return; }
      this.worker.onerror = () => { clearTimeout(timer); fail(); };
      this.worker.onmessage = (e) => {
        const line = String(e.data);
        if (line === "uciok") { this.send("setoption name Use NNUE value false"); this.send("isready"); }
        else if (line === "readyok") { clearTimeout(timer); resolve(); }
      };
      this.send("uci");
    });
    return this.ready;
  }
  send(command) { this.worker.postMessage(command); }
  stop() { if (this.worker) this.worker.terminate(); this.worker = null; this.ready = null; }
  // Resolves with {best, lines:[{score, move}]}; scores are from White's side.
  search(fen, { depth = 14, movetime = 700, lines = 1, skill = 20 } = {}) {
    const job = this.queue.then(async () => {
      await this.start();
      return new Promise((resolve) => {
        const found = [], sign = fen.split(" ")[1] === "w" ? 1 : -1;
        this.worker.onmessage = (e) => {
          const text = String(e.data);
          const info = text.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+)\b(?! (?:lower|upper)bound).*? pv (\S+)/);
          if (info) found[info[1] - 1] = { score: { [info[2]]: sign * Number(info[3]) }, move: info[4] };
          else if (text.startsWith("bestmove")) resolve({ best: text.split(" ")[1], lines: found.filter(Boolean) });
        };
        this.send("setoption name Skill Level value " + skill);
        this.send("setoption name MultiPV value " + lines);
        this.send("position fen " + fen);
        this.send(`go depth ${depth} movetime ${movetime}`);
      });
    });
    this.queue = job.catch(() => {});
    return job;
  }
}
