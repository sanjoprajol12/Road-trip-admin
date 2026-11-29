// The part of `qrcode` (1.5.4, MIT; TD-27) this app uses. The package ships no types; a few lines here
// avoid an extra @types dependency.
declare module 'qrcode' {
  interface BitMatrix {
    size: number;
    get(row: number, col: number): number;
  }
  export function create(
    text: string,
    options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' },
  ): { modules: BitMatrix };
}
