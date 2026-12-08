import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Pattern } from '../../utils/prefectureRegex/types';
import { validatePattern } from '../../utils/prefectureRegex/matcher';
import { LOOKAHEAD_INSERTS, insertText } from '../../utils/prefectureRegex/insertText';
import styles from './PatternInput.module.css';

interface PatternInputProps {
  patterns: Pattern[];
  onPatternsChange: (patterns: Pattern[]) => void;
}

export function PatternInput({ patterns, onPatternsChange }: PatternInputProps) {
  // パターンの id ごとの入力欄
  const inputRefs = useRef(new Map<string, HTMLInputElement>());
  // 挿入後に置くカーソル位置（値が反映された描画の後で適用する）
  const pendingCursor = useRef<{ id: string; position: number } | null>(null);

  // Tab キーによるフォーカス移動の最中か（keydown の既定動作でフォーカスが移る）
  const isTabbing = useRef(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') {
        return;
      }
      isTabbing.current = true;
      setTimeout(() => {
        isTabbing.current = false;
      });
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  // Tab で入力欄に来たときは全選択にせず、カーソルを末尾に置く
  const handleFocus = (input: HTMLInputElement) => {
    if (!isTabbing.current) {
      return;
    }
    const end = input.value.length;
    input.setSelectionRange(end, end);
  };

  useLayoutEffect(() => {
    const pending = pendingCursor.current;
    if (!pending) {
      return;
    }
    pendingCursor.current = null;
    const input = inputRefs.current.get(pending.id);
    if (input) {
      input.focus();
      input.setSelectionRange(pending.position, pending.position);
    }
  });

  const handlePatternChange = (id: string, value: string) => {
    const validation = validatePattern(value);
    const newPatterns = patterns.map((p) =>
      p.id === id ? { ...p, value, isValid: validation.isValid, error: validation.error } : p
    );
    onPatternsChange(newPatterns);
  };

  // 入力欄の冒頭に挿入する
  const handleInsert = (pattern: Pattern, text: string) => {
    const result = insertText(pattern.value, text);
    pendingCursor.current = { id: pattern.id, position: result.cursor };
    handlePatternChange(pattern.id, result.value);
  };

  const handleAddPattern = () => {
    const newId = String(Math.max(...patterns.map((p) => Number(p.id))) + 1);
    onPatternsChange([...patterns, { id: newId, value: '', isValid: true }]);
  };

  const handleRemovePattern = (id: string) => {
    if (patterns.length > 1) {
      onPatternsChange(patterns.filter((p) => p.id !== id));
    }
  };

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>正規表現パターン</h3>

      <button onClick={handleAddPattern} className={styles.addButton}>
        + パターンを追加
      </button>

      <div className={styles.patternList}>
        {patterns.map((pattern, index) => (
          <div key={pattern.id} className={styles.patternRow}>
            <span className={styles.patternLabel}>パターン{index + 1}:</span>

            <div className={styles.inputWrapper}>
              <span className={styles.anchor}>^</span>
              <input
                ref={(el) => {
                  if (el) {
                    inputRefs.current.set(pattern.id, el);
                  } else {
                    inputRefs.current.delete(pattern.id);
                  }
                }}
                type="text"
                value={pattern.value}
                onChange={(e) => handlePatternChange(pattern.id, e.target.value)}
                onFocus={(e) => handleFocus(e.currentTarget)}
                className={`${styles.input} ${pattern.error ? styles.inputError : ''}`}
                placeholder="例: (.)\\1..$"
              />
              <span className={styles.anchor}>$</span>
            </div>

            {LOOKAHEAD_INSERTS.map((insert) => (
              <button
                key={insert.label}
                onClick={() => handleInsert(pattern, insert.text)}
                className={styles.insertButton}
                tabIndex={-1}
                aria-label={insert.ariaLabel}
              >
                {insert.label}
              </button>
            ))}

            <button
              onClick={() => handlePatternChange(pattern.id, '')}
              className={styles.rowClearButton}
              tabIndex={-1}
              aria-label="パターンをクリア"
            >
              クリア
            </button>

            {patterns.length > 1 && (
              <button
                onClick={() => handleRemovePattern(pattern.id)}
                className={styles.removeButton}
                tabIndex={-1}
                aria-label="パターンを削除"
              >
                ×
              </button>
            )}

            {pattern.error && <span className={styles.error}>{pattern.error}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
