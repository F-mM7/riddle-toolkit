// ツール「都道府県集合」の探索ロジック
// 1行に1つの文字集合(ダミー文字を含む)を受け取り、各行に互いに異なる都道府県名(または県庁所在地名)を
// 1つずつ割り当てて、全ての行が同時に成立する名前の組と、そのときのダミー文字の割り当てを列挙する
// - ダミー文字は数字・英字(全角/半角、大文字/小文字は同一視)。名前の任意の1文字を表し、
//   同じダミー文字は全ての行を通じて同じ文字を表す。異なるダミー文字や明示文字と同じ文字になってもよい
// - 並べ替えありでは行と名前の文字の多重集合を、並べ替えなしでは位置ごとの文字を照合する

import { capitals, prefectures } from '../../data/regions';

export type NameTarget = 'prefecture' | 'capital';

export interface PrefectureSetOptions {
  /** true なら文字の並べ替えを許す(多重集合で照合する) */
  reorder: boolean;
  /** 照合する名前の種類 */
  target: NameTarget;
  /** 結果(名前の組)の件数の上限。既定 1000 */
  limit?: number;
  /** 1組あたりのダミー割り当ての件数の上限。既定 100 */
  assignmentLimit?: number;
}

export interface DummyAssignment {
  /** 正規化後(半角小文字)のダミー文字 */
  dummy: string;
  /** ダミー文字が表す文字 */
  char: string;
}

export interface PrefectureSetGroup {
  /** 行順に並べた名前の組 */
  names: string[];
  /** この組を成立させるダミー割り当て(ダミーを含まなければ [[]])。上限までの件数 */
  assignments: DummyAssignment[][];
  /** 割り当てが上限を超えたため一部だけを返したら true */
  assignmentsTruncated: boolean;
}

export interface PrefectureSetResult {
  /** 正規化後の各行(空行を除く) */
  sets: string[];
  groups: PrefectureSetGroup[];
  /** 上限に達して探索を打ち切ったら true */
  truncated: boolean;
}

const DEFAULT_LIMIT = 1000;
const DEFAULT_ASSIGNMENT_LIMIT = 100;

const DUMMY_PATTERN = /^[0-9a-z]$/;
// \s は全角空白(U+3000)も含む
const WHITESPACE_PATTERN = /\s/u;

const collator = new Intl.Collator('ja');

/** ダミー割り当て(ダミー文字 → 表す文字) */
type Assignment = ReadonlyMap<string, string>;

/** 1文字を正規化する: 全角英数字は半角に、英大文字は小文字にする */
function normalizeChar(ch: string): string {
  const code = ch.codePointAt(0)!;
  // 全角の ！(U+FF01)〜～(U+FF5E) のうち英数字だけを半角にする
  if (
    (code >= 0xff10 && code <= 0xff19) ||
    (code >= 0xff21 && code <= 0xff3a) ||
    (code >= 0xff41 && code <= 0xff5a)
  ) {
    return String.fromCodePoint(code - 0xfee0).toLowerCase();
  }
  if (code >= 0x41 && code <= 0x5a) {
    return ch.toLowerCase();
  }
  return ch;
}

/** 1行を正規化した文字の配列にする(空白は除く) */
function normalizeLine(line: string): string[] {
  return Array.from(line)
    .filter((ch) => !WHITESPACE_PATTERN.test(ch))
    .map(normalizeChar);
}

function isDummy(ch: string): boolean {
  return DUMMY_PATTERN.test(ch);
}

/** 文字ごとの出現数を数える */
function countChars(chars: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const ch of chars) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}

/** counts から ch を n 個取り除く。足りなければ false */
function takeChars(counts: Map<string, number>, ch: string, n: number): boolean {
  const have = counts.get(ch) ?? 0;
  if (have < n) return false;
  if (have === n) counts.delete(ch);
  else counts.set(ch, have - n);
  return true;
}

/** 並べ替えなし: 位置ごとに照合し、成立する拡張後の割り当て(高々1つ)を返す */
function extendPositional(
  line: readonly string[],
  name: readonly string[],
  assignment: Assignment
): Assignment[] {
  let next: Map<string, string> | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const target = name[i];
    if (!isDummy(ch)) {
      if (ch !== target) return [];
      continue;
    }
    const assigned = next?.get(ch) ?? assignment.get(ch);
    if (assigned !== undefined) {
      if (assigned !== target) return [];
      continue;
    }
    next ??= new Map(assignment);
    next.set(ch, target);
  }
  return [next ?? assignment];
}

/** 並べ替えあり: 多重集合で照合し、成立する拡張後の割り当てを全て返す */
function extendMultiset(
  line: readonly string[],
  name: readonly string[],
  assignment: Assignment
): Assignment[] {
  const remaining = countChars(name);
  const dummyCounts = new Map<string, number>();
  for (const ch of line) {
    if (isDummy(ch)) {
      dummyCounts.set(ch, (dummyCounts.get(ch) ?? 0) + 1);
    } else if (!takeChars(remaining, ch, 1)) {
      return [];
    }
  }

  // 割り当て済みのダミーが表す文字を取り除き、未割り当てのダミーを集める
  const unassigned: [string, number][] = [];
  for (const [dummy, count] of dummyCounts) {
    const assigned = assignment.get(dummy);
    if (assigned === undefined) {
      unassigned.push([dummy, count]);
    } else if (!takeChars(remaining, assigned, count)) {
      return [];
    }
  }
  if (unassigned.length === 0) return [assignment];

  // 未割り当てのダミーへ、残りの文字を出現数ごとに一貫して割り当てる全通りを列挙する
  const results: Assignment[] = [];
  const chosen = new Map(assignment);
  const assign = (index: number) => {
    if (index === unassigned.length) {
      // 文字数は行と名前で等しいので、全ダミーへ割り当て終えれば残りは空になる
      results.push(new Map(chosen));
      return;
    }
    const [dummy, count] = unassigned[index];
    for (const [ch, have] of [...remaining]) {
      if (have < count) continue;
      takeChars(remaining, ch, count);
      chosen.set(dummy, ch);
      assign(index + 1);
      chosen.delete(dummy);
      remaining.set(ch, (remaining.get(ch) ?? 0) + count);
    }
  };
  assign(0);
  return results;
}

const EMPTY_ASSIGNMENT: Assignment = new Map();

/**
 * 行 lineIndex に名前 nameIndex を割り当てられるか(割り当て assignment を広げて照合できるか)を返す関数。
 * 割り当ては列挙せず、成立するかだけを調べる
 */
type Compatibility = (lineIndex: number, nameIndex: number, assignment: Assignment) => boolean;

/** 並べ替えなしの照合可否。(行, 名前)ごとに、ダミーが表すべき文字を先に求めておく */
function createPositionalCompatibility(
  lines: readonly (readonly string[])[],
  names: readonly (readonly string[])[]
): Compatibility {
  // required[行][名前]: 照合に必要なダミーの割り当て。照合できなければ null。未計算なら undefined
  const required = lines.map(() => new Array<[string, string][] | null | undefined>(names.length));
  const requiredOf = (lineIndex: number, nameIndex: number): [string, string][] | null => {
    const cached = required[lineIndex][nameIndex];
    if (cached !== undefined) return cached;
    const line = lines[lineIndex];
    const name = names[nameIndex];
    let pairs: [string, string][] | null = null;
    if (line.length === name.length) {
      const map = new Map<string, string>();
      let ok = true;
      for (let i = 0; i < line.length && ok; i++) {
        const ch = line[i];
        if (!isDummy(ch)) ok = ch === name[i];
        else if (map.has(ch)) ok = map.get(ch) === name[i];
        else map.set(ch, name[i]);
      }
      if (ok) pairs = [...map];
    }
    required[lineIndex][nameIndex] = pairs;
    return pairs;
  };
  return (lineIndex, nameIndex, assignment) => {
    const pairs = requiredOf(lineIndex, nameIndex);
    if (pairs === null) return false;
    for (const [dummy, ch] of pairs) {
      const assigned = assignment.get(dummy);
      if (assigned !== undefined && assigned !== ch) return false;
    }
    return true;
  };
}

/** 並べ替えありの照合可否 */
function createMultisetCompatibility(
  lines: readonly (readonly string[])[],
  names: readonly (readonly string[])[]
): Compatibility {
  const lineInfo = lines.map((line) => ({
    explicit: countChars(line.filter((ch) => !isDummy(ch))),
    dummies: [...countChars(line.filter(isDummy))],
  }));
  const nameCounts = names.map(countChars);

  /** 未割り当てのダミー(出現数つき)へ、残りの文字を一貫して割り当てられるか */
  const canAssign = (
    remaining: Map<string, number>,
    unassigned: readonly [string, number][],
    index: number
  ): boolean => {
    if (index === unassigned.length) return true;
    const count = unassigned[index][1];
    for (const [ch, have] of [...remaining]) {
      if (have < count) continue;
      takeChars(remaining, ch, count);
      const ok = canAssign(remaining, unassigned, index + 1);
      remaining.set(ch, (remaining.get(ch) ?? 0) + count);
      if (ok) return true;
    }
    return false;
  };

  return (lineIndex, nameIndex, assignment) => {
    if (lines[lineIndex].length !== names[nameIndex].length) return false;
    const { explicit, dummies } = lineInfo[lineIndex];
    const remaining = new Map(nameCounts[nameIndex]);
    for (const [ch, count] of explicit) {
      if (!takeChars(remaining, ch, count)) return false;
    }
    const unassigned: [string, number][] = [];
    for (const [dummy, count] of dummies) {
      const assigned = assignment.get(dummy);
      if (assigned === undefined) unassigned.push([dummy, count]);
      else if (!takeChars(remaining, assigned, count)) return false;
    }
    // 出現数の多いダミーから決めると、行き詰まりが早く分かる
    unassigned.sort((a, b) => b[1] - a[1]);
    return canAssign(remaining, unassigned, 0);
  };
}

/**
 * 行 rows のそれぞれに、候補 domains[行] から互いに異なる名前を1つずつ選べるか(二部マッチング)を返す
 */
function hasDistinctNames(
  rows: readonly number[],
  domains: readonly (readonly number[])[]
): boolean {
  const rowOfName = new Map<number, number>();
  const augment = (row: number, visited: Set<number>): boolean => {
    for (const name of domains[row]) {
      if (visited.has(name)) continue;
      visited.add(name);
      const owner = rowOfName.get(name);
      if (owner === undefined || augment(owner, visited)) {
        rowOfName.set(name, row);
        return true;
      }
    }
    return false;
  };
  return rows.every((row) => augment(row, new Set()));
}

/**
 * ダミーを共有する2行の組ごとに、相手の行に別の名前を割り当てて両立できない候補を domains から除く。
 * 除くたびに関係する組を見直し、変化がなくなるまで繰り返す(候補は破壊的に絞る)。
 * 例えば同じ行が2つあると、並べ替えなしでは同じ名前しか両立しないので候補が尽きる。
 * どれかの行の候補が尽きたら false
 */
function makePairwiseConsistent(
  lines: readonly (readonly string[])[],
  names: readonly (readonly string[])[],
  domains: number[][],
  extend: (
    line: readonly string[],
    name: readonly string[],
    assignment: Assignment
  ) => Assignment[],
  compatible: Compatibility
): boolean {
  const dummySets = lines.map((line) => new Set(line.filter(isDummy)));
  const neighbors = lines.map((_, i) =>
    lines.flatMap((__, j) =>
      j !== i && [...dummySets[i]].some((d) => dummySets[j].has(d)) ? [j] : []
    )
  );
  const pending = lines.map((_, index) => index);
  const queued = new Set(pending);
  while (pending.length > 0) {
    const i = pending.shift()!;
    queued.delete(i);
    const before = domains[i].length;
    domains[i] = domains[i].filter((a) =>
      extend(lines[i], names[a], EMPTY_ASSIGNMENT).some((state) =>
        neighbors[i].every((j) => domains[j].some((b) => b !== a && compatible(j, b, state)))
      )
    );
    if (domains[i].length === 0) return false;
    if (domains[i].length === before) continue;
    for (const j of neighbors[i]) {
      if (!queued.has(j)) {
        queued.add(j);
        pending.push(j);
      }
    }
  }
  return true;
}

/** 割り当てを数字→英字の昇順に並べた配列にする */
function toAssignmentList(assignment: Assignment): DummyAssignment[] {
  return [...assignment.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([dummy, char]) => ({ dummy, char }));
}

function compareAssignmentLists(a: DummyAssignment[], b: DummyAssignment[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const diff = collator.compare(a[i].char, b[i].char);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

/** 入力を正規化した文字の配列の並びにする(空行を除く) */
function parseLines(input: string): string[][] {
  return input
    .split('\n')
    .map(normalizeLine)
    .filter((chars) => chars.length > 0);
}

/** 入力を正規化した各行(空行を除く)を返す */
export function parsePrefectureSets(input: string): string[] {
  return parseLines(input).map((chars) => chars.join(''));
}

/**
 * 正規化後に完全に同じになる行の組を返す(空行を除く)。
 * 各組は入力上の行番号(1始まり、空行を含めて数える)の昇順で、組は先頭の行番号の昇順に並ぶ
 */
export function findDuplicateLines(input: string): number[][] {
  const lineNumbers = new Map<string, number[]>();
  input.split('\n').forEach((line, index) => {
    const normalized = normalizeLine(line).join('');
    if (normalized.length === 0) return;
    const numbers = lineNumbers.get(normalized);
    if (numbers) numbers.push(index + 1);
    else lineNumbers.set(normalized, [index + 1]);
  });
  return [...lineNumbers.values()].filter((numbers) => numbers.length > 1);
}

/**
 * 文字集合の並び(1行に1つ)から、全ての行が成立する名前の組とダミー割り当てを列挙する
 */
export function solvePrefectureSets(
  input: string,
  options: PrefectureSetOptions
): PrefectureSetResult {
  const lines = parseLines(input);
  const sets = lines.map((chars) => chars.join(''));
  if (lines.length === 0) return { sets, groups: [], truncated: false };

  const limit = options.limit ?? DEFAULT_LIMIT;
  const assignmentLimit = options.assignmentLimit ?? DEFAULT_ASSIGNMENT_LIMIT;
  const names = [...new Set(options.target === 'prefecture' ? prefectures : capitals)].map((name) =>
    Array.from(name)
  );
  const extend = options.reorder ? extendMultiset : extendPositional;
  const compatible = options.reorder
    ? createMultisetCompatibility(lines, names)
    : createPositionalCompatibility(lines, names);
  // 各行の候補は、文字数が等しく、ダミー未割り当ての状態で照合できる名前(の添字)に限る
  const candidates = lines.map((line, lineIndex) =>
    names.flatMap((name, index) =>
      name.length === line.length && compatible(lineIndex, index, EMPTY_ASSIGNMENT) ? [index] : []
    )
  );
  // 2行ずつ見て両立しない候補を除き、どの行にも互いに異なる名前を割り当てられなければ解はない
  if (
    !makePairwiseConsistent(lines, names, candidates, extend, compatible) ||
    !hasDistinctNames(
      lines.map((_, index) => index),
      candidates
    )
  ) {
    return { sets, groups: [], truncated: false };
  }

  // laterDummies[k]: k 行目以降に出現するダミー文字(昇順)。
  // k 行目より前で決めた割り当てのうち、以降の照合に効くのはこれらだけ
  const laterDummies: string[][] = [];
  for (let k = lines.length; k >= 0; k--) {
    const dummies = new Set(k < lines.length ? laterDummies[k + 1] : []);
    if (k < lines.length) for (const ch of lines[k]) if (isDummy(ch)) dummies.add(ch);
    laterDummies[k] = [...dummies].sort();
  }

  /** 割り当てを k 行目以降に出現するダミーだけに絞る */
  const project = (assignment: Assignment, k: number): Assignment => {
    const projected = new Map<string, string>();
    for (const dummy of laterDummies[k]) {
      const ch = assignment.get(dummy);
      if (ch !== undefined) projected.set(dummy, ch);
    }
    return projected;
  };
  /** 絞った割り当ての重複判定用のキー */
  const keyOf = (assignment: Assignment, k: number): string =>
    laterDummies[k].map((dummy) => assignment.get(dummy) ?? '').join('\u0000');

  /** 名前の組を決めたとき、その組を成立させるダミー割り当てを上限+1件まで列挙する */
  const enumerateAssignments = (
    chosen: readonly number[]
  ): { assignments: DummyAssignment[][]; truncated: boolean } => {
    // feasible: (行, 絞った割り当て) から残りの行が成立するかのメモ
    const feasibleMemo = lines.map(() => new Map<string, boolean>());
    const feasible = (k: number, assignment: Assignment): boolean => {
      if (k === lines.length) return true;
      const key = keyOf(assignment, k);
      const memo = feasibleMemo[k].get(key);
      if (memo !== undefined) return memo;
      const ok = extend(lines[k], names[chosen[k]], assignment).some((next) =>
        feasible(k + 1, project(next, k + 1))
      );
      feasibleMemo[k].set(key, ok);
      return ok;
    };

    // 修正前と同じ順(行ごとの拡張を順に辿る)で、成立する枝だけを辿って列挙する
    const found: Assignment[] = [];
    const walk = (k: number, assignment: Assignment): boolean => {
      if (k === lines.length) {
        found.push(assignment);
        return found.length <= assignmentLimit;
      }
      for (const next of extend(lines[k], names[chosen[k]], assignment)) {
        if (!feasible(k + 1, project(next, k + 1))) continue;
        if (!walk(k + 1, next)) return false;
      }
      return true;
    };
    walk(0, new Map());

    const truncated = found.length > assignmentLimit;
    return {
      assignments: found
        .slice(0, assignmentLimit)
        .map(toAssignmentList)
        .sort(compareAssignmentLists),
      truncated,
    };
  };

  const groups: PrefectureSetGroup[] = [];
  let truncated = false;
  const used = new Set<number>();
  const chosen: number[] = [];

  /**
   * 名前を1つ決めた後の、以降の各行の候補を絞る。
   * 候補は「使用済みでない」かつ「いずれかの割り当てのもとで照合できる」名前に限る。
   * どれかの行の候補が尽きるか、以降の行に互いに異なる名前を割り当てられなければ null
   */
  const narrowDomains = (
    lineIndex: number,
    states: readonly Assignment[],
    domains: readonly (readonly number[])[]
  ): number[][] | null => {
    const next: number[][] = [];
    const rest: number[] = [];
    for (let k = lineIndex; k < lines.length; k++) {
      const domain = domains[k].filter(
        (index) => !used.has(index) && states.some((state) => compatible(k, index, state))
      );
      if (domain.length === 0) return null;
      next[k] = domain;
      rest.push(k);
    }
    return hasDistinctNames(rest, next) ? next : null;
  };

  // 行ごとのバックトラック。割り当ての全通りは持たず、以降の行に出現するダミーだけに絞った
  // 割り当ての集合(重複を除く)を持ち回し、成立する割り当てがあるかだけを追う。
  // 以降の行の候補(domains)も持ち回し、名前を1つ決めるたびに以降の行が成立しうるかを確かめて、
  // 解に届かない枝を早く打ち切る(打ち切るのは解のない枝だけなので、解の列挙順は変わらない)。
  // 最後の行まで決まったら、その組の割り当てを別に列挙する
  const search = (
    lineIndex: number,
    states: Assignment[],
    domains: readonly (readonly number[])[]
  ): boolean => {
    if (lineIndex === lines.length) {
      if (groups.length >= limit) {
        truncated = true;
        return false;
      }
      const { assignments, truncated: assignmentsTruncated } = enumerateAssignments(chosen);
      groups.push({
        names: chosen.map((index) => names[index].join('')),
        assignments,
        assignmentsTruncated,
      });
      return true;
    }
    const line = lines[lineIndex];
    for (const index of domains[lineIndex]) {
      if (used.has(index)) continue;
      const nextStates = new Map<string, Assignment>();
      for (const state of states) {
        for (const next of extend(line, names[index], state)) {
          const projected = project(next, lineIndex + 1);
          const key = keyOf(projected, lineIndex + 1);
          if (!nextStates.has(key)) nextStates.set(key, projected);
        }
      }
      if (nextStates.size === 0) continue;
      used.add(index);
      const nextStateList = [...nextStates.values()];
      const nextDomains = narrowDomains(lineIndex + 1, nextStateList, domains);
      if (nextDomains === null) {
        used.delete(index);
        continue;
      }
      chosen.push(index);
      const keepGoing = search(lineIndex + 1, nextStateList, nextDomains);
      chosen.pop();
      used.delete(index);
      if (!keepGoing) return false;
    }
    return true;
  };
  search(0, [EMPTY_ASSIGNMENT], candidates);

  return { sets, groups, truncated };
}
