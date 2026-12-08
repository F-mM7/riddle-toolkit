import type { PrefectureSetOptions, PrefectureSetResult } from './prefectureSet';

export type WorkerRequest = { type: 'solve'; input: string; options: PrefectureSetOptions };

export type WorkerResponse = { type: 'done'; result: PrefectureSetResult };
