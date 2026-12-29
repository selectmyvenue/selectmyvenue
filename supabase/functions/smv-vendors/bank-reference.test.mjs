import test from 'node:test';
import assert from 'node:assert/strict';
import { validBankReference } from './bank-reference.js';

test('Reject placeholders and malformed references, preserve real reference formats', () => {
  for (const ref of ['', '00000000', '00--00', '______', '0_00-0', 'ABC1', 'A B 3456', 'A'.repeat(65)]) {
    assert.equal(validBankReference(ref), false);
  }
  for (const ref of ['001235', 'AB_CD-12345', '202600987654', 'R'.repeat(64)]) {
    assert.equal(validBankReference(ref), true);
  }
});
