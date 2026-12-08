import { useEffect, useMemo, useState } from 'react';
import { findDuplicateLines, parsePrefectureSets } from '../../utils/prefectureSet/prefectureSet';
import type {
  DummyAssignment,
  NameTarget,
  PrefectureSetResult,
} from '../../utils/prefectureSet/prefectureSet';
import type { WorkerRequest, WorkerResponse } from '../../utils/prefectureSet/types';
import { ModeSelector } from '../PrefectureRegex/ModeSelector';
import styles from './PrefectureSet.module.css';

type ReorderMode = 'on' | 'off';

const REORDER_OPTIONS = [
  { value: 'on', label: 'あり' },
  { value: 'off', label: 'なし' },
] as const satisfies readonly { value: ReorderMode; label: string }[];

const TARGET_OPTIONS = [
  { value: 'prefecture', label: '都道府県名' },
  { value: 'capital', label: '県庁所在地名' },
] as const satisfies readonly { value: NameTarget; label: string }[];

/** 割り当て1つを「1=し 2=な」の形にする */
function formatAssignment(assignment: DummyAssignment[]): string {
  return assignment.map(({ dummy, char }) => `${dummy}=${char}`).join(' ');
}

/** 折りたたみ時に表示する割り当ての件数 */
const COLLAPSED_ASSIGNMENTS = 3;

/** Worker の結果。key は計算した入力とオプションの組 */
type Solved = { key: string } & ({ result: PrefectureSetResult } | { error: true });

export function PrefectureSet() {
  const [inputText, setInputText] = useState('');
  const [reorder, setReorder] = useState<ReorderMode>('on');
  const [target, setTarget] = useState<NameTarget>('prefecture');

  const [solved, setSolved] = useState<Solved | null>(null);
  // 割り当てを全件表示している組。新しい結果が届くと result が変わり、展開状態はリセットされる
  const [expanded, setExpanded] = useState<{
    result: PrefectureSetResult | null;
    groups: ReadonlySet<string>;
  }>({ result: null, groups: new Set() });

  const hasInput = useMemo(() => parsePrefectureSets(inputText).length > 0, [inputText]);
  const duplicateLines = useMemo(() => findDuplicateLines(inputText), [inputText]);
  const requestKey = JSON.stringify([inputText, reorder, target]);

  // 入力・オプションが変わったら前の Worker を止め、新しい Worker で計算する
  useEffect(() => {
    if (!hasInput) return;

    // 入力が変わった後に古い Worker のメッセージを反映しないための印
    let cancelled = false;
    const worker = new Worker(
      new URL('../../utils/prefectureSet/solver.worker.ts', import.meta.url),
      {
        type: 'module',
      }
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (cancelled) return;
      setSolved({ key: requestKey, result: event.data.result });
      worker.terminate();
    };
    worker.onerror = (event) => {
      if (cancelled) return;
      console.error(event);
      setSolved({ key: requestKey, error: true });
      worker.terminate();
    };
    const request: WorkerRequest = {
      type: 'solve',
      input: inputText,
      options: { reorder: reorder === 'on', target },
    };
    worker.postMessage(request);

    return () => {
      cancelled = true;
      worker.terminate();
    };
  }, [hasInput, requestKey, inputText, reorder, target]);

  // 今の入力・オプションの結果だけを表示する(古い結果は表示しない)
  const current = solved?.key === requestKey ? solved : null;
  const result = current && 'result' in current ? current.result : null;
  const expandedGroups =
    result !== null && expanded.result === result ? expanded.groups : new Set<string>();

  const toggleGroup = (groupKey: string) => {
    const next = new Set(expandedGroups);
    if (next.has(groupKey)) {
      next.delete(groupKey);
    } else {
      next.add(groupKey);
    }
    setExpanded({ result, groups: next });
  };

  return (
    <div className={styles.container}>
      <div className={styles.inputSection}>
        <div className={styles.selectors}>
          <ModeSelector
            label="並べ替え"
            options={REORDER_OPTIONS}
            value={reorder}
            onChange={setReorder}
          />
          <ModeSelector label="対象" options={TARGET_OPTIONS} value={target} onChange={setTarget} />
        </div>
        <label htmlFor="prefecture-set-input" className={styles.label}>
          文字集合
        </label>
        <textarea
          id="prefecture-set-input"
          className={styles.textarea}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={12}
          spellCheck={false}
        />
        {duplicateLines.length > 0 && (
          <p className={styles.warning} role="status">
            同じ行があります:{' '}
            {duplicateLines.map((numbers) => numbers.map((n) => `${n}行目`).join('・')).join('、')}
          </p>
        )}
      </div>

      <div className={styles.resultSection}>
        <h2 className={styles.label}>
          結果{hasInput && result !== null && `(${result.groups.length}件)`}
        </h2>

        {hasInput && current === null && <p className={styles.status}>計算中…</p>}

        {hasInput && current !== null && result === null && (
          <p className={styles.noResults}>計算中にエラーが発生しました</p>
        )}

        {hasInput && result !== null && (
          <>
            {result.truncated && <p className={styles.truncated}>上限に達したため打ち切りました</p>}
            {result.groups.length === 0 ? (
              <p className={styles.noResults}>該当なし</p>
            ) : (
              <div className={styles.resultList}>
                {result.groups.map((group) => {
                  const groupKey = group.names.join('\n');
                  const isExpanded = expandedGroups.has(groupKey);
                  const hiddenCount = group.assignments.length - COLLAPSED_ASSIGNMENTS;
                  const shown = isExpanded
                    ? group.assignments
                    : group.assignments.slice(0, COLLAPSED_ASSIGNMENTS);
                  return (
                    <div key={groupKey} className={styles.resultCard}>
                      <div className={styles.names}>
                        {group.names.map((name, idx) => (
                          <span key={idx} className={styles.name}>
                            {name}
                          </span>
                        ))}
                      </div>
                      {group.assignments.some((a) => a.length > 0) && (
                        <div className={styles.assignments}>
                          {shown.map((assignment, idx) => (
                            <div key={idx} className={styles.assignment}>
                              {formatAssignment(assignment)}
                            </div>
                          ))}
                          {isExpanded && group.assignmentsTruncated && <div>以下省略</div>}
                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              className={styles.toggle}
                              aria-expanded={isExpanded}
                              onClick={() => toggleGroup(groupKey)}
                            >
                              {isExpanded ? '閉じる' : `+${hiddenCount}`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
