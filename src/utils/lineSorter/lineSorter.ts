// 入力の各行を辞書順(五十音順・アルファベット順)の昇順に並べる

const collator = new Intl.Collator('ja');

/**
 * 改行区切りの文字列を行に分け、昇順に並べた配列を返す
 * - 各行の前後の空白は取り除き、空行は除く
 * - 重複した行はそのまま残す
 */
export function sortLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .sort(collator.compare);
}
