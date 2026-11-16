import type { BackwardIterator } from './BackwardIterator';

export interface Ident {
  isQuoted: boolean;
  name: string;
}

export function readIdents(iterator: BackwardIterator, maxlvl: number): Ident[] {
  return iterator.readIdents(maxlvl).map<Ident>((name) => {
    let isQuoted = false;
    if (name.match(/^\".*?\"$/)) {
      isQuoted = true;
      name = fixQuotedIdent(name);
    }
    return { isQuoted: isQuoted, name: name };
  });
}

export function fixQuotedIdent(str: string): string {
  return str.replace(/^\"/, '').replace(/\"$/, '').replace(/\"\"/, '"');
}
