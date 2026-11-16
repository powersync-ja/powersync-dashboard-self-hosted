import type { InstanceSchema } from '../../../instance-data/InstanceData';

export interface DBKeyword {
  name: string;
  detail?: string;
  documentation?: string;
}

export interface DBFunction {
  name: string;
  label?: string;
  insertSnippet?: string;
  detail?: string;
  documentation?: string;
}

export const DBKEYWORDS: DBKeyword[] = [
  'select',
  'from',
  'as',
  'cast',
  'where',
  'in',
  'not',
  'null',
  'integer',
  'text',
  'real',
  'blob'
].map((key) => ({
  name: key
}));

export interface ContextProvider {
  getSchema(): InstanceSchema;
  getKeywords(): Promise<DBKeyword[]>;
  getFunctions(): Promise<DBFunction[]>;
}
