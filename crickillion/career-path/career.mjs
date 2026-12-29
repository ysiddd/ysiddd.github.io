import {apiOrigin} from "../hosting-config.mjs";
import {createSession} from "../session.mjs";
import {findPlayer, playerSearchIndex} from "../search.mjs";
import {createSoundboard} from "../game-audio.mjs";

const {api, watch} = createSession(apiOrigin);
watch();
const base = "/api/career-path";
const activeKey = "crickillion-active-career";
const el = id => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
const formatDate = date => dateFormat.format(new Date(date + "T00:00:00Z"));
const sound = createSoundboard();
const marks = {correct: "✓", wrong: "×", hint: "?"};
const teamNicknames = {
  "Delhi Daredevils": ["delhi-daredevils", "DD"],
  "Kings XI Punjab": ["kings-xi-punjab", "KXIP"],
};
const fallbackLetters = {
  "chennai-super-kings": "CSK", "deccan-chargers": "DEC", "delhi-capitals": "DC", "gujarat-lions": "GL",
  "gujarat-titans": "GT", "kochi-tuskers-kerala": "KTK", "kolkata-knight-riders": "KKR",
  "lucknow-super-giants": "LSG", "mumbai-indians": "MI", "pune-warriors": "PWI", "punjab-kings": "PBKS",
  "rajasthan-royals": "RR", "rising-pune-supergiant": "RPS", "royal-challengers-bengaluru": "RCB", "sunrisers-hyderabad": "SRH",
};
let home;
let run;
let index;
let correction;
let busy = false;
let resetAt = 0;
let resetTimer;
let soundOn = localStorage.getItem("stadiumSound") !== "off";

function node(tag, content, className) {
  const item = document.createElement(tag);
  if (content !== undefined) item.textContent = content;
  if (className) item.className = className;
  return item;
}

function seasons(years) {
  const ranges = [];
  let first = years[0];
  let last = first;
  for (const year of [...years.slice(1), Infinity]) {
    if (year === last + 1) last = year;
    else {
      ranges.push(first === last ? String(first) : `${first}–${last}`);
      first = last = year;
    }
  }
  return ranges.join(", ");
}

function display(view) {
  const changed = document.body.dataset.view !== view;
  document.body.dataset.view = view;
  el("lobby").hidden = view !== "lobby";
  el("board").hidden = view !== "board";
  if (changed) window.scrollTo(0, 0);
}

function controls() {
  for (const key of ["start", "submit", "hint", "give-up", "history", "retry"]) el(key).disabled = busy;
}

function announce(text = "", warning = false) {
  el("feedback").textContent = text;
  el("feedback").dataset.tone = warning ? "warning" : "";
}

function problem(text = "") {
  el("error").textContent = text;
  el("error").hidden = !text;
}

async function perform(action) {
  if (busy) return;
  busy = true;
  problem();
  controls();
  try {
    await action();
  } catch (error) {
    if (error.status === 410 || error.status === 401) {
      el("history-dialog").close();
      try { await lobby(); } catch { /* Display the original error. */ }
    }
    if (error.status === 409 && run && !run.outcome) announce(error.message, true);
    else problem(error.message);
    el("retry").hidden = document.body.dataset.view !== "lobby";
  } finally {
    busy = false;
    controls();
  }
}

function watchReset(status) {
  clearTimeout(resetTimer);
  const delay = Math.max(0, (status.nextResetAt - status.serverTime) * 1000) + 250;
  resetAt = Date.now() + delay;
  resetTimer = setTimeout(refresh, delay);
}

function refresh() {
  if (document.body.dataset.view !== "lobby" || Date.now() < resetAt) return;
  if (!busy) perform(() => lobby());
  else resetTimer = setTimeout(refresh, 1000);
}

async function lobby() {
  home = await api(base + "/home");
  watchReset(home);
  sessionStorage.removeItem(activeKey);
  run = null;
  el("date").textContent = `Daily #${home.edition} · ${formatDate(home.date)}`;
  el("start").hidden = !home.canPlay;
  el("sign-in").hidden = home.canPlay;
  el("history").hidden = !home.canPlay;
  el("retry").hidden = true;
  el("start").textContent = home.daily?.status === "complete" ? "View result"
    : home.daily?.status === "playing" ? "Resume today’s puzzle" : "Play today";
  display("lobby");
}

async function loadPlayers() {
  if (index) return;
  const {players} = await api("/api/players");
  index = playerSearchIndex(players);
}

function renderTimeline(timeline) {
  const stops = timeline.map(stint => {
    const stop = node("li", undefined, "stop");
    const logo = node("div", undefined, "team-mark");
    const [asset, abbreviation] = teamNicknames[stint.name] || [stint.team, fallbackLetters[stint.team]];
    const image = node("img");
    const fallback = node("span", abbreviation || "", "logo-fallback");
    fallback.hidden = true;
    image.alt = "";
    image.width = image.height = 48;
    image.addEventListener("error", () => { image.hidden = true; fallback.hidden = false; }, {once: true});
    image.src = `../assets/ipl-teams/${asset}.webp`;
    logo.append(image, fallback);
    const label = node("div");
    label.append(node("h3", stint.name === "Pune Warriors" ? "Pune Warriors India" : stint.name), node("p", seasons(stint.seasons)));
    stop.append(logo, label);
    return stop;
  });
  el("timeline").replaceChildren(...stops);
}

function renderClues(clues, previousCount) {
  if (el("clues").childElementCount > previousCount) el("clues").replaceChildren();
  clues.slice(el("clues").childElementCount).forEach((clue, index) => {
    const row = node("div", undefined, previousCount && index === 0 ? "new" : "");
    row.append(node("dt", clue.label), node("dd", clue.value));
    el("clues").append(row);
  });
}

function render(state, feedback = "") {
  const newPuzzle = run?.id !== state.id;
  const finishedNow = !run?.outcome && state.outcome;
  const previousCount = newPuzzle ? 0 : run.clues.length;
  run = state;
  const left = Math.max(0, state.chances - state.turns.length);
  const isComplete = Boolean(state.outcome);
  if (newPuzzle) {
    renderTimeline(state.timeline);
    el("clues").replaceChildren();
    el("name").value = "";
    el("share-note").textContent = "";
  }
  renderClues(state.clues, previousCount);
  el("board-edition").textContent = `Daily #${state.edition} · ${formatDate(state.date)}`;
  el("chances-text").textContent = isComplete ? `${state.score}/${state.chances} points` : `${left} ${left === 1 ? "chance" : "chances"} left`;
  el("track").replaceChildren(...Array.from({length: state.chances}, (_, slot) => {
    const turn = state.turns[slot]?.kind;
    const mark = node("li", marks[turn] || "·");
    mark.dataset.turn = turn || "empty";
    mark.setAttribute("aria-label", turn ? `Chance ${slot + 1}: ${turn}` : `Chance ${slot + 1}: ${isComplete ? "unused" : "available"}`);
    return mark;
  }));
  const incorrect = state.turns.filter(turn => turn.kind === "wrong").map(turn => turn.name);
  el("tries").textContent = incorrect.length ? `Tried: ${incorrect.join(" · ")}` : "";
  el("tries").hidden = incorrect.length === 0;
  el("hint").hidden = !state.nextHint;
  el("actions").hidden = isComplete;
  el("result").hidden = !isComplete;
  el("game-title").textContent = isComplete ? "Career Path result" : "Who played this path?";
  announce(feedback);
  display("board");
  if (isComplete) {
    sessionStorage.removeItem(activeKey);
    el("today").hidden = state.date === home.date && Date.now() < resetAt;
    el("result").dataset.outcome = state.outcome;
    el("result").classList.toggle("revealed", Boolean(finishedNow));
    el("result-label").textContent = state.outcome === "solved" ? "Solved" : "The mystery player";
    el("result-answer").textContent = state.answer;
    el("result-score").textContent = state.outcome === "solved" ? `You scored ${state.score}/${state.chances}.` : "A new path opens at midnight IST.";
    el("result-answer").focus({preventScroll: !finishedNow});
  } else {
    sessionStorage.setItem(activeKey, state.id);
    if (newPuzzle) el("game-title").focus({preventScroll: true});
  }
}

function start() {
  return perform(async () => {
    const status = await api(base + "/home");
    home = status;
    if (!status.canPlay) return lobby();
    watchReset(status);
    const request = status.daily?.id ? api(`${base}/runs/${status.daily.id}`) : api(base + "/runs", {});
    const [state] = await Promise.all([request, status.daily?.status === "complete" ? null : loadPlayers()]);
    render(state);
  });
}

function clearCorrection() {
  correction = undefined;
  el("submit").textContent = "Guess";
}

function turn(command, playerId) {
  return perform(async () => {
    const count = run.turns.length;
    clearCorrection();
    const result = await api(`${base}/runs/${run.id}/${command}`, {turn: count, ...(playerId ? {playerId} : {})});
    if (command === "guess") el("name").value = "";
    const latest = result.turns.at(-1);
    const message = latest?.kind === "wrong" && result.turns.length > count ? `${latest.name} is not today’s player. Next clue revealed.`
      : command === "hint" ? "Next clue revealed." : "";
    render(result, message);
    if (result.outcome) sound.call(result.outcome === "solved" ? "4" : "wicket");
  });
}

el("start").addEventListener("click", start);
el("retry").addEventListener("click", () => perform(lobby));
el("name").addEventListener("input", () => { clearCorrection(); announce(); });
el("guess").addEventListener("submit", event => {
  event.preventDefault();
  if (!run || run.outcome || !index || busy) return;
  if (correction) return turn("guess", correction.id);
  const value = el("name").value.trim();
  if (!value) return announce("Enter the player’s full name.", true);
  const match = findPlayer(index, value);
  if (match.kind === "exact") return turn("guess", match.player.id);
  if (match.kind === "close") {
    correction = match.player;
    el("submit").textContent = "Confirm guess";
    return announce(`Did you mean ${correction.name}? Confirm or edit your guess.`, true);
  }
  announce(match.kind === "ambiguous" ? "That matches several names. Enter the player’s full name."
    : "Player not found. Check the spelling and try again.", true);
});
el("hint").addEventListener("click", () => turn("hint"));
el("give-up").addEventListener("click", () => {
  el("confirm").returnValue = "";
  el("confirm").showModal();
});
el("confirm").addEventListener("close", () => {
  if (el("confirm").returnValue === "give-up") turn("give-up");
});
el("rules-button").addEventListener("click", () => el("rules").showModal());
el("history").addEventListener("click", () => perform(async () => {
  const {scores} = await api(base + "/history");
  el("history-empty").hidden = scores.length > 0;
  el("history-list").replaceChildren(...scores.map(item => {
    const row = node("li");
    const button = node("button", undefined, "outline");
    button.append(node("span", formatDate(item.date)), node("strong", `${item.score}/4`));
    button.addEventListener("click", () => perform(async () => {
      const state = await api(`${base}/runs/${item.id}`);
      el("history-dialog").close();
      render(state);
    }));
    row.append(button);
    return row;
  }));
  el("history-dialog").showModal();
}));
el("today").addEventListener("click", start);
el("share").addEventListener("click", async () => {
  if (!run?.outcome) return;
  const symbols = {correct: "🟩", wrong: "🟥", hint: "🟨"};
  const track = run.turns.map(turn => symbols[turn.kind]).join("");
  const text = `Crickillion Career Path #${run.edition} · ${run.score}/${run.chances}${track ? "\n" + track : ""}`;
  const url = new URL("./", location.href).href;
  try {
    if (navigator.share) await navigator.share({title: "Crickillion Career Path", text, url});
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      el("share-note").textContent = "Result copied.";
    }
  } catch (error) {
    if (error.name !== "AbortError") el("share-note").textContent = "Sharing is unavailable in this browser.";
  }
});
const audio = new AbortController();
function startSound() {
  audio.abort();
  sound.setEnabled(soundOn).catch(() => {});
}
document.addEventListener("keydown", startSound, {signal: audio.signal});
document.addEventListener("pointerdown", startSound, {signal: audio.signal});
el("sound").setAttribute("aria-pressed", soundOn);
el("sound").addEventListener("click", async () => {
  soundOn = !soundOn;
  try { await sound.setEnabled(soundOn); } catch { soundOn = false; }
  el("sound").setAttribute("aria-pressed", soundOn);
  localStorage.setItem("stadiumSound", soundOn ? "on" : "off");
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
perform(async () => {
  const active = sessionStorage.getItem(activeKey);
  await lobby();
  if (home.daily?.id && home.daily.id === active) {
    const [state] = await Promise.all([api(`${base}/runs/${active}`), home.daily.status === "complete" ? null : loadPlayers()]);
    render(state);
  }
});
