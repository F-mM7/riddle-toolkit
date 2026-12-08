/** 都道府県集合の探索を画面とは別のスレッドで行い、結果をまとめて送る */
import { solvePrefectureSets } from './prefectureSet';
import type { WorkerRequest, WorkerResponse } from './types';

/** 画面のスレッドへ応答を1件送る */
const post = (response: WorkerResponse) => self.postMessage(response);

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type !== 'solve') return;
  post({ type: 'done', result: solvePrefectureSets(request.input, request.options) });
};
