// パターン入力欄の挿入ボタンで入れる文字列
export const LOOKAHEAD_INSERTS = [
  { label: '肯先', text: '(?=.*[])', ariaLabel: '肯定先読みを挿入' },
  { label: '否先', text: '(?!.*[])', ariaLabel: '否定先読みを挿入' },
] as const;

/**
 * 文字列の冒頭に挿入文字列を入れる
 * 戻り値の cursor は挿入した文字列の直後の位置
 */
export function insertText(value: string, text: string): { value: string; cursor: number } {
  return {
    value: text + value,
    cursor: text.length,
  };
}
