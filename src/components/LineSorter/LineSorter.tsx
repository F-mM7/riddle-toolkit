import { useMemo, useState } from 'react';
import { sortLines } from '../../utils/lineSorter/lineSorter';
import styles from './LineSorter.module.css';

export function LineSorter() {
  const [inputText, setInputText] = useState('');

  const sortedLines = useMemo(() => sortLines(inputText), [inputText]);

  return (
    <div className={styles.container}>
      {/* 入力エリア */}
      <div className={styles.inputSection}>
        <label htmlFor="line-sorter-input" className={styles.label}>
          入力
        </label>
        <textarea
          id="line-sorter-input"
          className={styles.textarea}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          spellCheck={false}
        />
      </div>

      {/* 結果表示エリア */}
      <div className={styles.resultSection}>
        <h2 className={styles.label}>結果</h2>
        <div className={styles.result}>
          {sortedLines.map((line, idx) => (
            <div key={idx} className={styles.line}>
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
