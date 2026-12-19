declare module 'power-assert' {
  import type * as nodeAssert from 'node:assert';

  const assert: typeof nodeAssert.strict;
  export default assert;
}
