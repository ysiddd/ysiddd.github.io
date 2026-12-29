export function normalize(text) {
  return text.toLowerCase().replaceAll("ß", "ss").normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "");
}

const nameParts = text => text.trim().split(/\s+/u).map(normalize).filter(Boolean);

function distance(left, right) {
  let beforePrevious;
  let previous = Array.from({length: right.length + 1}, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      let next = Math.min(previous[j] + 1, current[j - 1] + 1,
        previous[j - 1] + Number(left[i - 1] !== right[j - 1]));
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        next = Math.min(next, beforePrevious[j - 2] + 1);
      }
      current.push(next);
    }
    beforePrevious = previous;
    previous = current;
  }
  return previous[right.length];
}

function missingMiddle(parts, full) {
  if (parts.length < 2 || parts.length >= full.length || parts[0] !== full[0] || parts.at(-1) !== full.at(-1)) return false;
  let position = 1;
  for (const part of full.slice(1, -1)) {
    if (position < parts.length - 1 && part === parts[position]) position++;
  }
  return position === parts.length - 1;
}

export function playerSearchIndex(players) {
  const exact = new Map();
  const entries = players.map(player => {
    const canonical = nameParts(player.name);
    const aliases = [canonical, ...player.aliases.map(alias => nameParts(alias.text)).filter(parts => parts.length > 1)];
    const keys = new Set();
    const variants = new Set();
    for (const parts of aliases) {
      const key = parts.join("");
      if (!key) continue;
      variants.add(key);
      if (parts.length > 2) variants.add(parts[0] + parts.at(-1));
      if (missingMiddle(parts, canonical)) continue;
      keys.add(key);
    }
    for (const key of keys) {
      if (!exact.has(key)) exact.set(key, []);
      exact.get(key).push(player);
    }
    return {player, canonical, variants: [...variants]};
  });
  return {exact, entries};
}

export function findPlayer(index, text, {allowCorrection = true} = {}) {
  const parts = nameParts(text);
  const key = parts.join("");
  const exact = index.exact.get(key);
  if (exact?.length === 1) return {kind: "exact", player: exact[0]};
  if (exact?.length > 1) {
    const canonical = exact.filter(player => normalize(player.name) === key);
    if (canonical.length === 1) return {kind: "exact", player: canonical[0]};
    return {kind: "ambiguous"};
  }
  if (!allowCorrection || parts.length < 2 || parts[0].length < 2 || parts.at(-1).length < 2 || key.length < 6) {
    return {kind: "none"};
  }

  const limit = key.length < 8 ? 1 : 2;
  let best = limit + 1;
  let match;
  let tied = false;
  for (const {player, canonical, variants} of index.entries) {
    let edits = missingMiddle(parts, canonical) ? 0 : limit + 1;
    for (const variant of variants) {
      if (!edits) break;
      if (Math.abs(variant.length - key.length) <= Math.min(best, limit)) {
        edits = Math.min(edits, distance(key, variant));
      }
    }
    if (edits < best) {
      best = edits;
      match = player;
      tied = false;
    } else if (edits === best && edits <= limit) {
      tied = true;
    }
  }
  return tied ? {kind: "ambiguous"} : match ? {kind: "close", player: match} : {kind: "none"};
}
